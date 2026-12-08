(function () {
  const API = "/api/laquiniela";
  const ROLE = { portero: "POR", defensa: "DEF", centrocampista: "MED", delantero: "DEL" };
  const ROLE_FULL = { portero: "Portero", defensa: "Defensa", centrocampista: "Centrocampista", delantero: "Delantero" };
  const POS = { portero: "por", defensa: "def", centrocampista: "med", delantero: "del" };
  function posCls(role) { return POS[String(role || "").toLowerCase()] || "x"; }
  const POSCOL_BY_CODE = { POR: "#16a34a", DEF: "#b45309", MED: "#0891b2", CEN: "#0891b2", DEL: "#be123c" };
  const POSCOL_RING = { POR: "#22c55e", DEF: "#f59e0b", MED: "#38bdf8", CEN: "#38bdf8", DEL: "#ef4444" };
  function posRing(node, a, b) {
    if (!node) return node;
    const c1 = POSCOL_RING[roleBadge(a) || a], c2 = POSCOL_RING[roleBadge(b) || b];
    if (!c1) return node;
    const w = el("span", "posring");
    w.style.setProperty("--c1", c1);
    if (c2) w.style.setProperty("--c2", c2); else w.classList.add("single");
    w.appendChild(node);
    return w;
  }
  function posRingCls(elm, a, b) {
    if (!elm) return elm;
    const c1 = POSCOL_RING[roleBadge(a) || a], c2 = POSCOL_RING[roleBadge(b) || b];
    if (!c1) return elm;
    elm.classList.add("posring-clip");
    elm.style.setProperty("--c1", c1);
    if (c2) elm.style.setProperty("--c2", c2); else elm.classList.add("single");
    return elm;
  }
  // Dos porcentajes de ser titular, uno al lado del otro: E = el nuestro (EduMR), F = el de FutbolFantasy. Letra pequeña encima de cada uno.
  function probPar(p, cls) {
    const w = el("span", "pp2 " + cls);
    const uno = (letra, v, tit) => {
      const c = el("span", "pp2-c pp2-" + letra.toLowerCase());
      c.appendChild(el("i", null, letra));
      c.appendChild(el("b", null, v != null ? v + "%" : "—"));
      if (v != null) c.style.setProperty("--pc", pctColor(v));
      c.title = tit + (v != null ? ": " + v + "%" : ": sin dato");
      return c;
    };
    w.appendChild(uno("E", p.probE, "Nuestra probabilidad de ser titular"));
    w.appendChild(uno("F", p.prob, "Probabilidad de FutbolFantasy"));
    // Diferencia grande entre los dos (25 puntos o más): se marca para verla de un vistazo
    if (p.prob != null && Math.abs(p.probE - p.prob) >= 25) w.classList.add("pp2-dif");
    return w;
  }
  function statRow(p) {
    const row = el("div", "mcard-stats");
    const mk = (v, label, cls) => {
      const s = el("div", "mstat" + (cls ? " " + cls : ""));
      s.appendChild(el("b", null, String(v)));
      s.appendChild(el("small", null, label));
      return s;
    };
    row.appendChild(mk(Number(p.points) || 0, "PTS", "pts"));
    row.appendChild(mk(Number(p.matches) || 0, "PART", null));
    row.appendChild(mk((Number(p.avg) || 0).toFixed(1).replace(".", ","), "MEDIA", null));
    return row;
  }
  function splitBadge(b) {
    if (b.classList.contains("posb-dual")) return;
    const codes = String(b.textContent || "").split("·").map((s) => s.trim());
    if (codes.length === 2 && POSCOL_BY_CODE[codes[0]] && POSCOL_BY_CODE[codes[1]]) {
      b.textContent = "";
      b.classList.add("posb-dual");
      b.style.background = "";
      codes.forEach((c) => { const s = document.createElement("span"); s.textContent = c; s.style.background = POSCOL_BY_CODE[c]; b.appendChild(s); });
    }
  }
  function applySplits(root) {
    if (!root) return;
    if (root.nodeType === 1) {
      if (root.classList && root.classList.contains("posb")) splitBadge(root);
      if (root.querySelectorAll) root.querySelectorAll(".posb").forEach(splitBadge);
    }
  }
  try {
    new MutationObserver((muts) => { muts.forEach((m) => { m.addedNodes.forEach(applySplits); }); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
  let all = [];
  let shown = 18;
  let mktSort = { key: "", dir: -1 };
  let sortMode = "up";
  let quick = "";
  const QUICKS = [
    ["", "Todos"],
    ["racha", "🔥 En racha"],
    ["multipos", "🔀 Multiposición"],
  ];
  // Histórico de minutos (Futmondo, partidos terminados). Los cortes de cada filtro son MÍOS (no un dato de Futmondo):
  // se dicen en la línea de ayuda y se ven los números reales de cada jugador en su fila.
  // m = {n: partidos terminados, j: jugó, t: minutos, c: titular 85'+, s: titular cambiado, x: minuto medio de salida, b: desde banquillo, bm: minutos medios al entrar}
  const MQ = {
    m_mas: { hint: "Jugó al menos el 80% de los partidos de su equipo (mín. 4). Ordenados por minutos.", test: (m) => m.n >= 4 && m.j / m.n >= 0.8, sort: (a, b) => b.t - a.t,
      line: (m) => "Jugó " + m.j + " de " + m.n + " partidos · " + m.t + "'" },
    m_90: { hint: "Titular y completo (85' o más) en al menos el 70% de los partidos que juega (mín. 3).", test: (m) => m.j >= 3 && m.c / m.j >= 0.7, sort: (a, b) => b.c / b.j - a.c / a.j || b.t - a.t,
      line: (m) => "90' en " + m.c + " de " + m.j + " partidos" + (m.s ? " · cambiado " + m.s + (m.s === 1 ? " vez" : " veces") : "") },
    m_pronto: { hint: "Titular al que quitan antes del 85' en la mitad o más de sus titularidades, y sale de media sobre el 70' o antes (mín. 3 titularidades).", test: (m) => m.c + m.s >= 3 && m.s / (m.c + m.s) >= 0.5 && m.x > 0 && m.x <= 70, sort: (a, b) => a.x - b.x,
      line: (m) => "Cambiado " + m.s + " de " + (m.c + m.s) + " titularidades · sale sobre el " + m.x + "'" },
    m_revul: { hint: "Entra desde el banquillo en la mitad o más de los partidos que juega (mín. 2).", test: (m) => m.j >= 2 && m.b / m.j >= 0.5, sort: (a, b) => b.b / b.j - a.b / a.j || b.b - a.b,
      line: (m) => "Desde el banquillo " + m.b + " de " + m.j + " · juega " + m.bm + "' de media" },
    m_poco: { hint: "Juega menos de la mitad de los partidos de su equipo (mín. 4). Ordenados de menos a más.", test: (m) => m.n >= 4 && m.j / m.n < 0.5, sort: (a, b) => a.j / a.n - b.j / b.n || a.t - b.t,
      line: (m) => "Jugó " + m.j + " de " + m.n + " partidos · " + m.t + "'" },
  };
  let minsMap = null, minsCover = null, minsLoading = false, minsFail = false;
  function minsOf(p) { return (minsMap && p && minsMap[p.id]) || null; }
  async function loadMinutos() {
    if (minsLoading) return;
    minsLoading = true;
    try {
      const d = await (await fetch(API + "/minutos")).json();
      if (d && d.map && Object.keys(d.map).length) { minsMap = d.map; minsCover = d.cover || null; minsFail = false; }
      else if (!minsMap) minsFail = true;
    } catch (e) { if (!minsMap) minsFail = true; }
    minsLoading = false;
    if (MQ[quick] && $("marketGrid")) { const y = window.scrollY; renderGrid(); window.scrollTo(0, y); }
    if (MQ[pltMin] && $("pltList")) { const y = window.scrollY; renderPltList(); window.scrollTo(0, y); }
  }
  document.addEventListener("cx:swr", (ev) => { const u = (ev.detail && ev.detail.url) || ""; if (/\/minutos/.test(u)) loadMinutos(); });
  function renderChips() {
    const box = $("mercChips");
    if (!box) return;
    box.innerHTML = "";
    QUICKS.filter(([k]) => k === "" || MQ[k]).forEach(([k, label]) => {
      const b = el("button", "mx-chip" + (quick === k ? " active" : ""), label);
      b.type = "button";
      b.addEventListener("click", () => { quick = k; shown = 18; renderChips(); renderGrid(); });
      box.appendChild(b);
    });
  }
  let teamFilter = "";
  let rangeInit = false;
  let cmpInit = false, cmpSeq = 0, cmpDetail = {};
  const cmpSel = { a: null, b: null };
  let rangeMin = 0;
  let rangeMax = Infinity;
  // Probabilidad de jugar (FutbolFantasy): "", "90", "70" o "low" (en duda, menos del 50 %).
  let probSel = "";
  const MS_KEY = "merc_state";
  let msRestored = false;
  function saveMercState() {
    try {
      const sr = $("mjSearch"), rl = $("mjRole");
      sessionStorage.setItem(MS_KEY, JSON.stringify({ q: sr ? sr.value : "", sortMode, quick, teamFilter, role: rl ? rl.value : "", rangeMin, rangeMax: rangeMax === Infinity ? 0 : rangeMax, probSel, hlPeriod, mktSort, shown }));
    } catch (e) {}
  }
  function restoreMercState() {
    if (msRestored) return; msRestored = true;
    renderChips();
    let st = null;
    try { st = JSON.parse(sessionStorage.getItem(MS_KEY) || "null"); } catch (e) {}
    if (!st) return;
    sortMode = st.sortMode || sortMode; quick = QUICKS.some(([k]) => k === st.quick) ? st.quick : ""; teamFilter = st.teamFilter || "";
    rangeMin = Number(st.rangeMin) || 0; rangeMax = Number(st.rangeMax) || Infinity;
    probSel = st.probSel || "";
    if (st.hlPeriod) hlPeriod = st.hlPeriod;
    if (st.mktSort && typeof st.mktSort === "object") mktSort = st.mktSort;
    shown = Math.max(18, Number(st.shown) || 18);
    const sr = $("mjSearch"); if (sr && st.q) sr.value = st.q;
    const rl = $("mjRole"); if (rl) rl.value = st.role || "";
    document.querySelectorAll("#mxRole .mx-chip").forEach((x) => x.classList.toggle("active", (x.dataset.role || "") === (st.role || "")));
    document.querySelectorAll("#mxPrice .mx-chip").forEach((x) => x.classList.toggle("active", (Number(x.dataset.min) || 0) === rangeMin && (Number(x.dataset.max) || Infinity) === rangeMax));
    document.querySelectorAll("#mxProb .mx-chip").forEach((x) => x.classList.toggle("active", (x.dataset.prob || "") === probSel));
    document.querySelectorAll(".merc-segbtn").forEach((x) => x.classList.toggle("active", x.dataset.sort === sortMode));
    renderChips(); syncClubActive();
  }
  function resetMercFilters() {
    const sr = $("mjSearch"); if (sr) sr.value = "";
    const sg = $("mjSuggest"); if (sg) { sg.innerHTML = ""; sg.hidden = true; }
    const rl = $("mjRole"); if (rl) rl.value = "";
    sortMode = "all"; quick = ""; teamFilter = ""; rangeMin = 0; rangeMax = Infinity; probSel = ""; shown = 18; mktSort = { key: "", dir: -1 };
    document.querySelectorAll("#mxRole .mx-chip").forEach((x) => x.classList.toggle("active", !(x.dataset.role || "")));
    document.querySelectorAll("#mxPrice .mx-chip").forEach((x) => x.classList.toggle("active", !(Number(x.dataset.max) || 0) && !(Number(x.dataset.min) || 0)));
    document.querySelectorAll("#mxProb .mx-chip").forEach((x) => x.classList.toggle("active", !(x.dataset.prob || "")));
    document.querySelectorAll(".merc-segbtn").forEach((x) => x.classList.toggle("active", x.dataset.sort === "all"));
    renderChips(); syncClubActive(); renderGrid();
  }

  function $(id) { return document.getElementById(id); }
  // Botón "Volver": vuelve atrás solo si venimos de esta misma web; si no (enlace externo, pestaña nueva) va a un sitio sensato.
  function goBack(fallback) {
    let same = false;
    try { same = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
    if (same && history.length > 1) history.back(); else location.href = fallback || "/fantasy/";
  }
  function backBtn(fallback, extra, label) {
    const b = el("button", "bk" + (extra ? " " + extra : ""));
    b.innerHTML = "<svg class=\"gi\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M15 5l-7 7 7 7\"/></svg><span class=\"bk-t\"></span>";
    b.querySelector(".bk-t").textContent = label || "Inicio";
    b.type = "button"; b.setAttribute("aria-label", "Volver a " + (label || "Inicio"));
    b.addEventListener("click", () => goBack(fallback));
    return b;
  }
  // Botón pequeño de actualizar (arriba a la derecha en las páginas de partido)
  function refreshBtn() {
    const b = el("button", "pp-refresh");
    b.type = "button"; b.setAttribute("aria-label", "Actualizar");
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>';
    b.addEventListener("click", () => { if (b.classList.contains("spin")) return; b.classList.add("spin"); setTimeout(() => location.reload(), 450); });
    return b;
  }
  function money(n) { return Number(n || 0).toLocaleString("es-ES"); }
  function horaTxt(v) { try { return new Date(v).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }); } catch (e) { return ""; } }
  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function stripAccents(s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function formatDots(v) { const d = String(v == null ? "" : v).replace(/\D/g, "").replace(/^0+(?=\d)/, ""); return d.replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  // true si Futmondo manda un valor real (0 incluido) y no un hueco (no jugó).
  function fitPlayed(p, idx) { const r = (p.fit || p.fitness || [])[idx]; return !(r === null || r === undefined || r === "" || r === "-" || r === "–"); }
  function roleBadge(role) { return ROLE[String(role || "").toLowerCase()] || ""; }
  function roleFull(role) { return ROLE_FULL[String(role || "").toLowerCase()] || ""; }
  function initials(name) {
    const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    return ((parts[0] ? parts[0][0] : "?") + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }
  const DEFAULT_AVATAR = "/img/avatar.svg";
  const FFB = "https://media.futbolfantasy.com/thumb/150x150/v202610200350/uploads/images/jugadores/ficha/";
  const FF_FALLBACK = { "aaron-mayol": FFB + "17376.png", "unai-santos": FFB + "16982.png", "2000153028": FFB + "16760.png", "jose-antonio-morante": FFB + "16154.png" };
  function photoImg(src, cls) {
    const im = el("img", cls || "");
    im.loading = "lazy";
    im.alt = "";
    im.src = src || DEFAULT_AVATAR;
    im.addEventListener("error", () => {
      const cur = im.getAttribute("src") || "";
      // Caras de Futmondo que no existen: se usa la de FutbolFantasy (si la hay) antes del avatar
      const k = (cur.match(/faces\/\d+\/([^/.]+)\.png/) || [])[1];
      const ff = k && FF_FALLBACK[k];
      if (ff && cur !== ff) { im.addEventListener("error", () => { if (im.getAttribute("src") !== DEFAULT_AVATAR) im.src = DEFAULT_AVATAR; }, { once: true }); im.src = ff; return; }
      if (cur !== DEFAULT_AVATAR) im.src = DEFAULT_AVATAR;
    }, { once: true });
    return im;
  }
  function statusInfo(s) {
    if (!s) return null;
    if (s === "redcard") return { cls: "st-red", label: "" };
    if (String(s).indexOf("injured") === 0) return { cls: "st-inj", label: "+" };
    if (s === "doubt") return { cls: "st-doubt", label: "?" };
    return null;
  }
  // "Tocado" hoy o ayer según las novedades (lo pone el servidor en el mercado, campo `toc`).
  function tocTag(p) {
    if (!p || !p.toc || statusInfo(p.status)) return null;
    const t = el("span", "toc-tag", "Tocado");
    t.title = "Tocado · " + (p.toc.d || "") + (p.toc.t ? " " + p.toc.t : "");
    return t;
  }
  function statusLabel(s) {
    if (!s) return "Disponible";
    if (s === "redcard") return "Sancionado";
    if (String(s).indexOf("injured") === 0) return "Lesionado";
    if (s === "doubt") return "Duda";
    return "Disponible";
  }
  function fmtDia(v) {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  function pct(v, chg) {
    const prev = (Number(v) || 0) - (Number(chg) || 0);
    if (prev <= 0) return "";
    const p = (Number(chg) || 0) / prev * 100;
    return " (" + (p >= 0 ? "+" : "") + p.toFixed(2).replace(".", ",") + "%)";
  }

  function playerCard(p, onClick) {
    const card = el("div", "mcard" + (onClick ? " clickable" : ""));
    const photoWrap = el("div", "mcard-photo");
    photoWrap.appendChild(posRing(photoImg(p.photo, "mcard-img"), p.role, p.role2));
    const st = statusInfo(p.status);
    if (st) photoWrap.appendChild(el("span", "mcard-badge " + st.cls, st.label));
    card.appendChild(photoWrap);
    const body = el("div", "mcard-body");
    body.appendChild(el("div", "mcard-name", p.name));
    const rb = roleBadge(p.role), rb2 = roleBadge(p.role2);
    if (rb) {
      const roles = el("div", "mcard-roles");
      const b = el("span", "mcard-role" + (rb2 ? " multi" : "") + " posb posb-" + posCls(p.role), rb + (rb2 ? " · " + rb2 : ""));
      b.title = roleFull(p.role) + (rb2 ? " · " + roleFull(p.role2) + " (multiposición)" : "");
      roles.appendChild(b);
      body.appendChild(roles);
    }
    if (p.team) {
      const row = el("div", "mcard-team");
      if (p.logo) { const lg = el("img", "mcard-crest"); lg.src = p.logo; lg.alt = ""; lg.loading = "lazy"; row.appendChild(lg); }
      row.appendChild(el("span", null, p.team));
      clubLink(row, p.team);
      body.appendChild(row);
    }
    body.appendChild(statRow(p));
    body.appendChild(el("div", "mcard-val", money(p.value) + " €"));
    const chg = Number(p.change) || 0;
    if (chg > 0) body.appendChild(el("div", "mcard-trend up", "▲ " + formatDots(chg) + " €" + pct(p.value, chg)));
    else if (chg < 0) body.appendChild(el("div", "mcard-trend down", "▼ " + formatDots(-chg) + " €" + pct(p.value, chg)));
    else body.appendChild(el("div", "mcard-trend flat", "—"));
    card.appendChild(body);
    if (onClick) card.addEventListener("click", () => onClick(p));
    return card;
  }

  let hlPeriod = "1";
  // Si no hay dato de ese periodo NO se usa el de otro (antes salía la subida de hoy con el rótulo "7 días"): cuenta 0 y se pinta "—".
  function hlKnown(p) {
    if (hlPeriod === "1") return true;
    return (hlPeriod === "all" ? p.chgAll : p["chg" + hlPeriod]) != null;
  }
  function hlChange(p) {
    if (hlPeriod === "1") return Number(p.change) || 0;
    if (!hlKnown(p)) return 0;
    return Number(hlPeriod === "all" ? p.chgAll : p["chg" + hlPeriod]) || 0;
  }
  let rachasData = null;
  function renderMejorFichaje() {
    const box = $("mercRachas");
    if (!box) return;
    box.innerHTML = "";
    const best = buildBest();
    if (best) {
      box.appendChild(best);
      mountScrollBar($("mercBestRow"), $("mercBestBar"));
    }
  }
  function bestPicks() {
    const cand = all.filter((p) => p.fitness && p.fitness.length >= 3 && p.value > 0);
    return cand.slice().sort((a, b) => expOf(b) - expOf(a));
  }
  // Destacados: los 6 con mejor calidad/precio = más puntos de media por millón de valor.
  // Solo entran jugadores con partidos suficientes, media decente, sin lesión ni sanción y que no estén bajando de valor (ni hoy ni en 7 días).
  function bestValue(max) {
    const j0 = (all || []).reduce((m, p) => Math.max(m, Number(p.matches) || 0), 0);
    return (all || [])
      .filter((p) => (Number(p.matches) || 0) >= Math.max(3, 0.6 * j0) && (Number(p.avg) || 0) >= 8 && !/injured|redcard/.test(p.status || "") && Number(p.value) > 0 && (Number(p.change) || 0) >= 0 && !(p.chg7 != null && Number(p.chg7) < 0))
      .map((p) => Object.assign({ _r: (Number(p.avg) || 0) / (Number(p.value) / 1e6) }, p))
      .sort((a, b) => b._r - a._r)
      .slice(0, max || 6);
  }
  // Libres / con dueño: dato de Futmondo (`computer`: true = sin dueño en la liga). Un jugador con dueño no se ficha
  // por su valor sino pagando su cláusula, así que no se mezcla con los libres. Si Futmondo no manda el dato, no se filtra.
  function rtbByOwner(list, own) {
    if (!list.some((p) => typeof p.computer === "boolean")) return { list: list, ok: false };
    return { list: list.filter((p) => (own === "dueno" ? p.computer === false : p.computer === true)), ok: true };
  }
  // Inicio: los 6 libres más rentables, con el mismo diseño de filas que la pestaña "Jugadores rentables".
  function renderRachas() {
    const box = $("rachasOut");
    if (!box) return;
    box.innerHTML = "";
    box.appendChild(el("h2", "rtb-title", "Jugadores rentables"));
    const fr = rtbByOwner(bestValue(Infinity), "libres");
    const full = fr.list;
    box.appendChild(el("div", "rtb-sub", (fr.ok ? "Libres · puntos" : "Puntos") + " de media por cada millón" + (lastMarketAt ? " · " + horaTxt(lastMarketAt) : "")));
    if (!full.length) { box.appendChild(el("div", "cx-sk")); return; }
    const top = full[0]._r;
    const list = el("div", "rtb-list");
    full.slice(0, 6).forEach((p, i) => list.appendChild(rtbRow(p, i, top)));
    box.appendChild(list);
    const more = el("button", "rtb-more", "Ver más jugadores"); more.type = "button";
    more.addEventListener("click", () => { switchTab("rentables"); try { window.scrollTo(0, 0); } catch (e) {} });
    box.appendChild(more);
  }

  function fmtDiaLargo(v) {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("es-ES", { weekday: "long", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
  }
  // "2026-10-09" -> "09/10" (clSince, guardado como fecha simple sin hora).
  function fmtDiaCorto(v) {
    const m = String(v || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[3] + "/" + m[2] : "";
  }

  function reasonOf(p) {
    const parts = [];
    const fit = (p.fitness || []).map(Number);
    const med = Number(p.avg) || 0;
    if (med) parts.push("media " + med.toFixed(1).replace(".", ","));
    let racha = 0; for (let i = fit.length - 1; i >= 0; i--) { if (fit[i] > 0) racha++; else break; }
    if (racha >= 3) parts.push(racha + " partidos puntuando");
    if (p.prob != null) parts.push(p.prob + "% de jugar");
    if (p.casaFf != null) parts.push(p.casaFf ? "juega en casa" : "juega fuera");
    return parts.join(" · ") || "buen momento de forma";
  }

  function renderClausGrid(box, list, j0) {
    box.innerHTML = "";
    if (!list.length) { box.appendChild(el("p", "market-empty", "Sin clausulazos jugosos ahora mismo.")); return; }
    const grid = el("div", "claus-grid");
    list.forEach((p) => {
      const card = el("div", "claus-card2");
      const ph = el("div", "claus-photo2"); ph.appendChild(photoImg(p.photo, "claus-img"));
      const cst = statusInfo(p.status);
      if (cst) ph.appendChild(el("span", "mcard-badge " + cst.cls, cst.label));
      card.appendChild(ph);
      const body = el("div", "claus-body2");
      body.appendChild(el("div", "claus-name2", p.name || ""));
      const rb = roleBadge(p.role), rb2 = roleBadge(p.role2);
      if (rb) {
        const pros = el("div", "claus-pos");
        pros.appendChild(el("span", "posb posb-" + posCls(p.role), rb));
        if (rb2) pros.appendChild(el("span", "posb posb-" + posCls(p.role2), rb2));
        body.appendChild(pros);
      }
      const tm = el("div", "claus-team claus-meta");
      if (p.logo) { const lg = el("img", "racha-crest"); lg.src = p.logo; lg.alt = ""; lg.loading = "lazy"; tm.appendChild(lg); }
      if (p.team) tm.appendChild(el("span", "claus-meta-t", p.team));
      clubLink(tm, p.team);
      tm.appendChild(el("i", "claus-meta-sep", "·"));
      const av = el("img", "claus-ownav"); av.src = p.ownerPhoto || "/img/avatar.svg"; av.alt = ""; av.loading = "lazy";
      av.addEventListener("error", () => { av.style.visibility = "hidden"; });
      tm.appendChild(av);
      tm.appendChild(el("span", "claus-meta-o", p.owner || "?"));
      body.appendChild(tm);
      // Últimos partidos: para saber de un vistazo si merece la pena pagar
      // la cláusula (en racha de verdad) o si los puntos/la media vienen de
      // partidazos ya lejanos, con el mismo formato que "Jugadores en racha".
      const fit = (p.fitness || []).map((x) => Number(x) || 0);
      if (fit.length) {
        const fitWrap = el("div", "claus-fitwrap");
        
        const scores = el("div", "racha-scores claus-fit-scores");
        const n = Math.min(5, fit.length);
        for (let k = n - 1; k >= 0; k--) {
          const v = Math.round(fit[fit.length - 1 - k]);
          const j = jLab(p.team, fit.length, k, j0);
          const cls = v >= 6 ? " hi" : v >= 4 ? " mid" : v > 0 ? " lo" : v < 0 ? " neg" : (fitPlayed(p, fit.length - 1 - k) ? " z0" : " zero");
          const cell = el("span", "racha-chip" + cls);
          if (j > 0) cell.appendChild(el("i", null, "J" + j));
          cell.appendChild(el("b", null, v !== 0 ? String(v) : (fitPlayed(p, fit.length - 1 - k) ? "0" : "–")));
          scores.appendChild(cell);
        }
        fitWrap.appendChild(scores);
        body.appendChild(fitWrap);
      }
      const st = el("div", "claus-stats");
      const sbox = (val, lab, cls) => { const b = el("div", "claus-stat" + (cls ? " " + cls : "")); b.appendChild(el("b", null, String(val))); b.appendChild(el("small", null, lab)); return b; };
      st.appendChild(sbox(Number(p.points) || 0, "PTS"));
      st.appendChild(sbox((Number(p.avg) || 0).toFixed(1).replace(".", ","), "Media", "media"));
      st.appendChild(sbox((Number(p.clause) / 1e6).toFixed(1).replace(".", ",") + " M", "Cláusula", "clause"));
      body.appendChild(st);
      if (p.clNewOwner) body.appendChild(el("div", "claus-newowner", "🆕 nuevo dueño"));
      const diff = (Number(p.clause) || 0) - (Number(p.value) || 0);
      const vrow = el("div", "claus-val");
      vrow.appendChild(el("b", null, "Valor " + money(p.value) + " €"));
      vrow.appendChild(el("span", "claus-above", "+" + (diff / 1e6).toFixed(1).replace(".", ",") + " M sobre valor"));
      body.appendChild(vrow);
      // Historial de la cláusula: sin tener que entrar en la ficha, para
      // ver de un vistazo si se la han ido subiendo (la están "defendiendo")
      // o lleva igual, directamente en la tarjeta.
      if (p.clChg != null || p.clUp) {
        const up = el("div", "claus-lastup" + (p.clUp ? " yes" : ""));
        const amtTxt = p.clUp ? (p.clUp.amt >= 1e6 ? (p.clUp.amt / 1e6).toFixed(1).replace(".", ",") + " M" : formatDots(Math.round(p.clUp.amt)) + " €") : "";
        up.textContent = p.clUp ? "📈 Subió +" + amtTxt + " · " + fmtDiaCorto(p.clUp.d) : "Sin subidas desde " + fmtDiaCorto(p.clSince);
        body.appendChild(up);
      }
      // Estado y % de jugar: se toman del mercado en vivo (se refresca solo) y, si no está, de lo guardado.
      const live = (all || []).find((x) => String(x.id) === String(p.id)) || {};
      const stt = live.status || p.status;
      const prb = live.prob != null ? live.prob : p.prob;
      const sl = statusLabel(stt);
      const sc = stt === "redcard" ? "red" : String(stt || "").indexOf("injured") === 0 ? "inj" : stt === "doubt" ? "doubt" : "ok";
      const stEl = el("span", "claus-status " + sc); stEl.appendChild(el("i", "claus-st-dot")); stEl.appendChild(document.createTextNode(sl + (sc !== "ok" && prb != null ? " · " + prb + "% de jugar" : "")));
      if (sc !== "ok") vrow.appendChild(stEl);
      else if (live.toc) { const tg = tocTag(live); if (tg) vrow.appendChild(tg); }
      const blocked = p.unlock && new Date(p.unlock).getTime() > Date.now();
      if (blocked) body.appendChild(el("div", "claus-lock", "🔒 se libera el " + fmtDiaLargo(p.unlock)));
      card.appendChild(body);
      card.addEventListener("click", () => openFicha(p)); try { card.dataset.pid = p.id || ""; } catch (e) {}
      grid.appendChild(card);
    });
    box.appendChild(grid);
  }

  let clausAll = [], clausJ0 = 0, clausPos = "", clausSort = "desc";
  function clausApply() {
    const box = $("clausOut");
    if (!box) return;
    let list = clausAll.filter((p) => !(clausPos && p.role !== clausPos && p.role2 !== clausPos));
    if (clausSort === "asc") list = list.slice().sort((a, b) => (Number(a.clause) || 0) - (Number(b.clause) || 0));
    else list = list.slice().sort((a, b) => (Number(b.clause) || 0) - (Number(a.clause) || 0));
    renderClausGrid(box, list, clausJ0);
  }
  function bindClausFilters() {
    const bind = (id, attr, set) => {
      const row = $(id);
      if (!row || row.dataset.bound) return;
      row.dataset.bound = "1";
      row.querySelectorAll(".claus-chip").forEach((b) => b.addEventListener("click", () => {
        row.querySelectorAll(".claus-chip").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
        set(b.dataset[attr] || "");
      }));
    };
    bind("clausPos", "pos", (v) => { clausPos = v || ""; clausApply(); });
    bind("clausSort", "sort", (v) => { clausSort = v || "desc"; clausApply(); });
  }
  async function renderClausulas() {
    const box = $("clausOut");
    if (!box || box.dataset.loaded === "1") return;
    box.dataset.loaded = "1";
    bindClausFilters();
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem("claus_cache") || "null"); } catch (e) {}
    let timer = null;
    if (cached && cached.players && cached.players.length) { clausAll = cached.players; clausJ0 = Number(cached.jornada) || 0; clausApply(); }
    else {
      box.innerHTML = '<p class="muted small" id="clausMsg">Analizando tu liga…</p>';
      const t0 = Date.now();
      timer = setInterval(() => {
        const m = box.querySelector("#clausMsg");
        if (m) m.textContent = "Analizando tu liga… " + Math.round((Date.now() - t0) / 1000) + " s · suele tardar 10-20 s";
      }, 1000);
    }
    try {
      const d = await (await fetch(API + "/clausulas")).json();
      if (timer) clearInterval(timer);
      const list = (d && d.players) || [];
      const j0 = Number(d && d.jornada) || 0;
      const upd = $("clausUpdated");
      if (upd) upd.textContent = d && d.updatedAt ? "Actualizado " + horaTxt(d.updatedAt) + " · cada 30 min" : "Cada 30 min";
      clausAll = list; clausJ0 = j0; clausApply();
      try { localStorage.setItem("claus_cache", JSON.stringify({ at: Date.now(), jornada: j0, players: list })); } catch (e) {}
    } catch (e) { if (timer) clearInterval(timer); if (!(cached && cached.players)) box.innerHTML = '<p class="market-empty">No se pudo cargar.</p>'; }
  }

  function badgeCls(b) {
    const s = stripAccents(String(b || "").toLowerCase());
    if (s.indexOf("oficial") >= 0) return "of";
    if (s.indexOf("negociac") >= 0) return "neg";
    if (s.indexOf("rumor") >= 0) return "rum";
    return "ot";
  }
  // Color del estado de un fichaje (valores reales de la fuente: Oficial, Cerrado, Acuerdo, Negociación, Interés, Rumor, Cedible, Cancelado)
  function fxTone(b) {
    const t = stripAccents(String(b || "").toLowerCase());
    if (/oficial|cerrado/.test(t)) return "ok";
    if (/acuerdo|negociac|interes/.test(t)) return "wip";
    if (/cancelad/.test(t)) return "no";
    return "mute";
  }
  function fichImg(urls, cls) {
    const list = (urls || []).filter(Boolean);
    if (!list.length) return null;
    const wrap = el("div", cls);
    const im = el("img"); im.alt = ""; im.decoding = "async"; // sin loading=lazy: en "Últimos cambios" las fotos pequeñas se quedaban en blanco hasta recargar
    let i = 0;
    im.addEventListener("error", () => { i++; if (i < list.length) im.src = list[i]; else wrap.remove(); });
    im.src = list[0];
    wrap.appendChild(im);
    return wrap;
  }
  // Banner de marca para fichajes sin foto: degradado con los colores de los clubes (origen -> destino)
  const CLUB_COL = [[/barc/, "#a50044"], [/real madrid/, "#1e3a8a"], [/atletico|atleti/, "#c8102e"], [/sevilla/, "#d71920"], [/betis/, "#0a7d3b"], [/valencia/, "#e8731a"], [/athletic|bilbao/, "#d4121a"], [/sociedad/, "#0067b1"], [/villarreal/, "#b58900"], [/celta/, "#2a7fbf"], [/osasuna/, "#c0102e"], [/getafe/, "#004fa3"], [/rayo/, "#d6101f"], [/espanyol/, "#0069b5"], [/mallorca/, "#c8102e"], [/alaves/, "#0052a5"], [/girona/, "#d6192b"], [/palmas/, "#b58900"], [/levante/, "#9b1030"], [/elche/, "#0c8a3f"], [/oviedo/, "#0b4aa2"], [/depor/, "#1d4ed8"], [/racing|santander/, "#0a7d3b"], [/malaga/, "#0b66c3"], [/tottenham|spurs/, "#132257"], [/psg|paris/, "#004170"], [/arsenal/, "#d4001e"], [/chelsea/, "#034694"], [/man.* city|manchester city/, "#1f6fa8"], [/man.* united|manchester united/, "#da291c"], [/liverpool/, "#c8102e"], [/bayern/, "#dc052d"], [/inter\b/, "#0a3a8c"], [/milan/, "#c8102e"], [/juventus/, "#1f2937"], [/napoli/, "#1e88e5"], [/dortmund/, "#b58900"], [/leverkusen/, "#c81d1d"], [/benfica/, "#c1001f"], [/porto/, "#003a8c"], [/ajax/, "#c8102e"], [/newcastle/, "#222222"], [/west ham/, "#7a263a"], [/aston villa/, "#670e36"], [/everton/, "#003399"], [/brighton/, "#0057b8"], [/sporting/, "#0b7a3b"], [/roma/, "#8b1c2c"], [/lazio/, "#6cb4e4"], [/atalanta/, "#1d4ed8"]];
  function clubColor(name) {
    const n = stripAccents(String(name || "").toLowerCase());
    for (const [re, c] of CLUB_COL) if (re.test(n)) return c;
    let h = 0; for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) % 360;
    return "hsl(" + h + " 55% 32%)";
  }
  function clubLogo(name, fallback) {
    const k = teamCanon(name);
    const p = (all || []).find((x) => x.logo && teamCanon(x.team) === k);
    return (p && p.logo) || fallback || "";
  }
  function brandBan(ban, clubs, soloCrest) {
    const a = clubs[0] || "", b = clubs[1] || clubs[0] || "";
    ban.style.backgroundImage = clubs.length ? "linear-gradient(105deg, " + clubColor(a) + " 0%, " + clubColor(b) + " 100%)" : "";
    [[a, "l", clubs.length === 1 ? soloCrest : ""], [clubs.length > 1 ? b : "", "r", ""]].forEach((c) => {
      if (!c[0]) return;
      const wrap = el("div", "fich2-bc " + c[1]);
      const src = clubLogo(c[0], c[2]);
      if (src) { const im = el("img"); im.src = src; im.alt = ""; im.addEventListener("error", () => { im.remove(); wrap.textContent = String(c[0]).slice(0, 3).toUpperCase(); }); wrap.appendChild(im); }
      else wrap.textContent = String(c[0]).slice(0, 3).toUpperCase();
      ban.appendChild(wrap);
    });
  }
  let fichLoaded = false;

  // ---- Últimas actualizaciones (alineaciones, lesiones, dudas, sanciones, mercado Futmondo) ----
  const UP_CATS = {
    "once-ok": ["Once confirmado", "#16a34a", '<path d="M5 12.5l4.5 4.5L19 7.5"/>'],
    "once": ["Once probable", "#0ea5e9", '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M12 5v14M4 12h16"/>'],
    "tocado": ["Tocado", "#f59e0b", '<path d="M12 4v10"/><circle cx="12" cy="18" r="1.4"/>'],
    "lesion": ["Lesión", "#ef4444", '<path d="M12 5v14M5 12h14"/>'],
    "duda": ["Duda", "#eab308", '<path d="M9.5 9a2.6 2.6 0 1 1 3.6 2.4c-.8.4-1.1.9-1.1 1.8"/><circle cx="12" cy="17" r="1"/>'],
    "sancion": ["Sanción", "#dc2626", '<rect x="7" y="4" width="10" height="16" rx="1.5"/>'],
    "recuperado": ["Recuperado", "#16a34a", '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'],
    "convocatoria": ["Convocatoria", "#6366f1", '<path d="M8 6h11M8 12h11M8 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'],
    "mercado": ["Mercado Futmondo", "#22c55e", '<path d="M4 17l5-5 4 4 7-8"/><path d="M15 8h5v5"/>'],
    "clasificacion": ["Clasificación", "#2563eb", '<path d="M5 20V10M12 20V4M19 20v-7"/>'],
    "goleadores": ["Goleadores", "#db2777", '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>'],
    "chollo": ["Chollo del día", "#0891b2", '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18"/>'],
    "rachas": ["Racha", "#ea580c", '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>'],
    "otro": ["Novedad", "#94a3b8", '<circle cx="12" cy="12" r="8"/>']
  };
  const UP_FILTERS = [["todo", "Todo"], ["once", "Onces"], ["lesion", "Lesiones y dudas"], ["sancion", "Sanciones"], ["mercado", "Mercado"]];
  const UP_GROUP = { "once-ok": "once", "once": "once", "convocatoria": "once", "tocado": "lesion", "lesion": "lesion", "duda": "lesion", "recuperado": "lesion", "sancion": "sancion", "mercado": "mercado", "clasificacion": "otro", "goleadores": "otro", "chollo": "otro", "rachas": "otro", "otro": "otro" };
  // Filas del diario de LaLiga (sin jugador): valores actualizados, clasificación y goleadores. Van en Inicio y en Últimos cambios, nunca en Noticias.
  const DIARIO_CATS = { mercado: 1, clasificacion: 1, goleadores: 1, chollo: 1, rachas: 1 };
  let updData = null, updFilter = "todo";
  try { const sv = localStorage.getItem("merc_updf"); if (sv && UP_FILTERS.some((f) => f[0] === sv)) updFilter = sv; } catch (e) {}
  // Equipo del titular ("Alineación confirmada de Real Madrid" → "Real Madrid") para poder
  // llevar al club y al partido desde Últimas actualizaciones.
  // OJO: un once nuevo casi siempre es para el partido QUE VIENE; el de la jornada en curso
  // puede estar ya jugado (su alineación se publicó antes). Por eso se guardan dos:
  //   jmNext  → el próximo partido sin jugar (el del once nuevo)
  //   jmLast  → el último que ya se jugó (ahí están los puntos de cada jugador)
  let jmCache = null, jmDay = 0;
  async function jornadaMap() {
    if (jmCache) return jmCache;
    jmCache = {};
    const anota = (m, tipo, dia) => {
      [m.home, m.away].forEach((t) => {
        if (!t) return;
        const k = teamCanon(t);
        const e = jmCache[k] = jmCache[k] || {};
        if (tipo === "last") { if (!e.last) e.last = { m, dia }; }
        else if (!e.next) e.next = { m, dia };
      });
    };
    try {
      const cur = await (await fetch(API + "/jornada")).json();
      jmDay = Number(cur.matchday) || 0;
      const ms = (cur.matches || []).slice();
      const jugado = (m) => !!(m.live && m.live.state === "final");
      // Primero los que ya se jugaron (de la jornada en curso) y luego los que quedan.
      ms.filter(jugado).forEach((m) => anota(m, "last", jmDay));
      // Un adelantado (J23 el 2/12/2026) se juega antes que lo que queda de la jornada: es el próximo partido de esos equipos
      (cur.adelantados || []).filter((m) => !jugado(m)).forEach((m) => anota(m, "next", Number(m.adelantado)));
      (cur.adelantados || []).filter(jugado).forEach((m) => anota(m, "last", Number(m.adelantado)));
      ms.filter((m) => !jugado(m)).forEach((m) => anota(m, "next", jmDay));
    } catch (e) {}
    try {
      if (jmDay && jmDay < 38) {
        const nxt = await (await fetch(API + "/jornada?jornada=" + (jmDay + 1))).json();
        const nd = Number(nxt.matchday) || (jmDay + 1);
        (nxt.matches || []).forEach((m) => anota(m, "next", nd));
      }
    } catch (e) {}
    return jmCache;
  }
  function updLinks(x, jm) {
    const t = String(x.title || "");
    const cand = [
      (t.match(/\b(?:de|del)\s+([A-ZÁÉÍÓÚÑa-záéíóúñ0-9 .'-]{3,30})$/i) || [])[1],
      (t.match(/^([A-ZÁÉÍÓÚÑa-záéíóúñ0-9 .'-]{3,30}?)\s+(?:ya|también|sufre|pierde|vuelve|renueva)/i) || [])[1],
    ].filter(Boolean);
    const alias = (window.EduTeams && EduTeams.TEAMS) || [];
    // "Convocatoria de Real Madrid disponible" → el club es "Real Madrid", no "Real Madrid disponible".
    const LIMPIA = /\s+(disponible|confirmad[oa]|publicad[oa]|actualizad[oa]|oficial|en\s+duda|lesionad[oa]|sancionad[oa]|ya)\s*$/i;
    let club = "";
    for (const c of cand) {
      const limpio = String(c).replace(LIMPIA, "").trim();
      const k = teamCanon(limpio);
      const hit = alias.find((z) => z.k === k);
      if (hit) { club = limpio; break; }
    }
    if (!club) return null;
    const box = el("div", "up-links");
    const href = window.EduTeams ? EduTeams.href(club) : "";
    if (href) {
      const a = el("a", "up-club", club);
      a.href = href;
      box.appendChild(a);
    }
    const e = jm[teamCanon(club)] || {};
    const partidoHref = (o) => "/fantasy/guiafantasy/partido/" + matchSlug(o.m.home, o.m.away) + "?j=" + (o.m.aplazado || o.m.adelantado || o.dia || "");
    const near = e.next || e.last;
    if (near) {
      // Dos botones distintos: el del PRÓXIMO partido (alineación) y el del ÚLTIMO partido jugado (puntos)
      const esOnce = x.cat === "once" || x.cat === "once-ok" || x.cat === "convocatoria";
      const a2 = el("a", "up-tomatch", e.next ? (esOnce ? (x.cat === "once-ok" ? "Ver alineación confirmada · próximo partido" : "Ver alineación probable · próximo partido") : "Ver próximo partido") : "Ver último partido jugado");
      a2.href = partidoHref(near);
      box.appendChild(a2);
    }
    // El que ya se jugó se queda a mano: ahí están los puntos de cada jugador.
    if (e.last && e.next) {
      const a3 = el("a", "up-tolast", "Ver último partido jugado");
      a3.href = partidoHref(e.last);
      box.appendChild(a3);
    }
    return box;
  }
  // Clave de cada cambio para que "Últimos cambios" del Inicio lleve justo a ese (Edu 01/11)
  const updKey = (x) => [x.cat, x.time, x.title].join("|");
  let pendingUpdKey = "";
  function focusUpd() {
    if (!pendingUpdKey) return false;
    const r = [...document.querySelectorAll("#updOut .up-row")].find((e) => e.dataset.k === pendingUpdKey);
    if (!r) return false;
    pendingUpdKey = "";
    r.classList.add("up-focus");
    try { r.scrollIntoView({ block: "start" }); } catch (e) {}
    setTimeout(() => r.classList.remove("up-focus"), 2600);
    return true;
  }
  async function paintActualizaciones() {
    const box = $("updOut"), fb = $("upFilters");
    if (!box || !updData) return;
    const jm = await jornadaMap();
    // Sin barra de filtros (Onces / Lesiones / Sanciones / Mercado): se enseña todo en orden de hora (Edu, 01/11)
    if (fb) { fb.innerHTML = ""; fb.hidden = true; }
    updFilter = "todo";
    box.innerHTML = "";
    let shown = 0;
    (updData.days || []).forEach((d) => {
      const items = d.items.filter((x) => updFilter === "todo" || UP_GROUP[x.cat] === updFilter);
      if (!items.length) return;
      const sec = el("section", "up-day");
      sec.appendChild(el("h3", "up-date", d.day));
      const list = el("div", "up-list");
      items.slice(0, 150).forEach((x) => {
        shown++;
        const c = UP_CATS[x.cat] || UP_CATS.otro;
        const row = el("article", "up-row");
        row.dataset.k = updKey(x);
        row.style.setProperty("--uc", c[1]);
        const left = el("div", "up-left");
        const ph = x.photo ? el("img", "up-photo") : null;
        if (ph) {
          ph.src = x.photo; ph.alt = ""; ph.loading = "lazy";
          // Sin foto en Futmondo: el escudo de su club, nunca un hueco vacío
          ph.addEventListener("error", () => { if (x.logo && ph.src !== x.logo) { ph.src = x.logo; ph.classList.add("up-photo-crest"); } else ph.remove(); }); left.appendChild(ph);
          // La foto grande es la del jugador cuando la noticia habla de uno solo
          const p0 = x.pid ? (all || []).find((q) => String(q.id) === String(x.pid)) : x.players && x.players.length === 1 && x.players[0].photo === x.photo ? playerByFullName(x.players[0].name) : null;
          if (p0) { ph.classList.add("club-link"); ph.addEventListener("click", () => openFicha(p0)); try { ph.dataset.pid = p0.id || ""; } catch (e) {} }
        }
        const ib = el("span", "up-ico");
        ib.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + c[2] + "</svg>";
        left.appendChild(ib);
        row.appendChild(left);
        const body = el("div", "up-body");
        const meta = el("div", "up-meta");
        meta.appendChild(el("span", "up-cat", c[0]));
        if (x.time) meta.appendChild(el("span", "up-time", x.time));
        body.appendChild(meta);
        body.appendChild(el("div", "up-title", x.title));
        const links = updLinks(x, jm);
        if (links) body.appendChild(links);
        // Registro propio: una sola línea con el motivo (sin repetir foto y nombre)
        if (x.pid) {
          const p1 = (x.players || [])[0];
          const d1 = p1 ? [p1.from ? "Antes: " + p1.from : "", String(p1.to || "").split(" · ").slice(1).join(" · ")].filter(Boolean).join(" · ") : "";
          if (d1) body.appendChild(el("div", "up-det", d1));
        } else if (x.players && x.players.length) {
          const det = el("div", "up-chg");
          x.players.forEach((p) => {
            const r = el("div", "up-pl");
            const pf = playerByFullName(p.name);
            if (pf) { r.classList.add("club-link"); r.setAttribute("role", "link"); r.addEventListener("click", () => openFicha(pf)); try { r.dataset.pid = pf.id || ""; } catch (e) {} }
            if (p.photo) { const im = el("img"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); r.appendChild(im); }
            r.appendChild(el("strong", "", p.name));
            const tr = el("span", "up-tr");
            tr.textContent = (p.from && p.to) ? (p.from + "  →  " + p.to) : (p.to || p.from || "");
            r.appendChild(tr);
            det.appendChild(r);
          });
          body.appendChild(det);
        }
        row.appendChild(body);
        list.appendChild(row);
      });
      sec.appendChild(list);
      box.appendChild(sec);
    });
    if (!shown) box.innerHTML = '<p class="muted small">Sin actualizaciones de este tipo ahora mismo.</p>';
  }
  let updTry = 0;
  async function renderActualizaciones() {
    const box = $("updOut");
    if (!box) return;
    if (!updData) box.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i></div>';
    try {
      const d = await (await fetch(API + "/ultimos-cambios")).json();
      if (d && d.days && d.days.length) { updData = d; updTry = 0; }
      else if (updTry < 3) { updTry++; setTimeout(() => { if (currentTab === "actualizaciones") renderActualizaciones(); }, 3000 * updTry); }
      const upd = $("updUpdated");
      if (upd) upd.textContent = "";
    } catch (e) {}
    if (updData) {
      paintActualizaciones();
      // Los enlaces a la ficha necesitan el mercado cargado: si aún no está, se pintan en cuanto llegue (sin mover la pantalla)
      if (!all || !all.length) load().then(() => { if (currentTab === "actualizaciones" && all && all.length) { const y = window.scrollY; paintActualizaciones(); window.scrollTo(0, y); } }).catch(() => {});
    }
    else box.innerHTML = '<p class="muted small">No se han podido cargar las actualizaciones.</p>';
  }

  async function renderFichajes() {
    const box = $("fichOut");
    if (!box || fichLoaded) return;
    fichLoaded = true;
    box.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i></div>';
    try {
      const d = await (await fetch(API + "/fichajes")).json();
      const groups = (d && d.groups) || [];
      const upd = $("fichUpdated");
      if (upd) upd.textContent = "";
      box.innerHTML = "";
      if (!groups.length) { box.innerHTML = '<p class="muted small">Sin movimientos ahora mismo.</p>'; return; }
      groups.forEach((g) => {
        const sec = el("section", "fx-day");
        if (g.date) sec.appendChild(el("h3", "fx-date", g.date));
        const list = el("div", "fx-list");
        g.items.forEach((x, i) => {
          const bc = x.badge ? badgeCls(x.badge) : "ot";
          const row = el("article", "fx fx-" + bc + " fx-t-" + fxTone(x.badge));
          row.style.animationDelay = Math.min(i, 8) * 40 + "ms";
          const main = fichImg([x.photo, x.clubCrest], "fx-photo");
          if (main) row.appendChild(main);
          const body = el("div", "fx-body");
          const meta = el("div", "fx-meta");
          if (x.badge) { const st = el("span", "fx-st"); st.appendChild(el("i", "fx-dot")); st.appendChild(document.createTextNode(x.badge)); meta.appendChild(st); }
          if (x.time) { const tm = el("span", "fx-time"); tm.appendChild(ico("clock")); tm.appendChild(document.createTextNode(x.time)); meta.appendChild(tm); }
          body.appendChild(meta);
          body.appendChild(el("h4", "fx-title", x.title || ""));
          if (x.clubs && x.clubs.length) {
            const rt = el("div", "fx-ruta");
            x.clubs.forEach((c, k) => {
              if (k) rt.appendChild(ico("arrow", "fx-arr"));
              const chip = el("span", "fx-club");
              const src = clubLogo(c, x.clubs.length === 1 ? x.clubCrest : "");
              if (src) { const im = el("img"); im.src = src; im.alt = ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); chip.appendChild(im); }
              chip.appendChild(document.createTextNode(c));
              rt.appendChild(chip);
            });
            body.appendChild(rt);
          }
          if (x.extract) body.appendChild(el("p", "fx-extract", x.extract));
          if (x.link) { const a = el("button", "fx-link"); a.type = "button"; a.appendChild(document.createTextNode("Leer noticia")); a.appendChild(ico("arrow")); a.addEventListener("click", () => openNoticia(x.link, x.title)); body.appendChild(a); }
          row.appendChild(body);
          if (x.thumb) { const th = el("div", "fx-thumb"); th.style.backgroundImage = 'url("' + x.thumb + '")'; const t = new Image(); t.onerror = () => th.remove(); t.src = x.thumb; row.appendChild(th); }
          list.appendChild(row);
        });
        sec.appendChild(list);
        box.appendChild(sec);
      });
    } catch (e) {
      // Fallo puntual (p. ej. justo durante un despliegue): se permite reintentar y se reintenta solo una vez.
      fichLoaded = false;
      box.innerHTML = "";
      const em = el("p", "muted small", "No se pudo cargar los movimientos. ");
      const rb = el("button", "fx-link", "Reintentar"); rb.type = "button";
      rb.addEventListener("click", () => renderFichajes());
      em.appendChild(rb); box.appendChild(em);
      if (!fichRetried) { fichRetried = true; setTimeout(() => { if (!fichLoaded && box.isConnected) renderFichajes(); }, 2500); }
    }
  }
  let fichRetried = false;

  const akey = (s) => stripAccents(String(s || "").toLowerCase()).replace(/[^a-z0-9]/g, "");
  function nameSlug(s) { return stripAccents(String(s || "").toLowerCase()).replace(/[^a-z0-9]/g, ""); }
  // URL de la ficha de un jugador: /jugador/<id>/<nombre>
  // (el id es el de Futmondo; el nombre solo hace la URL legible).
  function playerUrl(name) {
    const p = marketInfo(name);
    if (p && p.id) return "/jugador/" + encodeURIComponent(p.id) + "/" + nameSlug(p.name);
    return "";
  }
  function openPlayerByName(name) {
    const u = playerUrl(name);
    if (u) { location.href = u; return; }
    const q = stripAccents(String(name || "").toLowerCase());
    if (!q || !all || !all.length) return;
    const p = all.find((x) => stripAccents(x.name).toLowerCase() === q) || all.find((x) => stripAccents(x.name).toLowerCase().indexOf(q) >= 0 || q.indexOf(stripAccents(x.name).toLowerCase()) >= 0);
    if (p) openFicha(p);
  }
  function renderBench(list, title) {
    const box = el("div", "alin-bench");
    box.appendChild(el("div", "alin-bench-h", title || "Alternativas al once"));
    const grid = el("div", "alin-bench-grid");
    list.forEach((p) => {
      const c = el("div", "alin-bp");
      const ph = el("div", "alin-bimg");
      if (p.photo) { const im = el("img"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; ph.appendChild(im); }
      c.appendChild(ph);
      if (p.probE != null) c.appendChild(probPar(p, "alin-bprob2"));
      else if (p.prob != null) { const bp = el("span", "alin-bprob", p.prob + "%"); bp.title = probTitle(p.prob); c.appendChild(bp); }
      c.appendChild(el("span", "alin-bname", p.last || p.name));
      c.addEventListener("click", () => openPlayerByName(p.full || p.name));
      grid.appendChild(c);
    });
    box.appendChild(grid);
    return box;
  }
  function posGroup(pos) {
    return /portero/i.test(pos) ? "Portero" : /defensa/i.test(pos) ? "Defensa" : /delantero/i.test(pos) ? "Delantero" : "Mediocampista";
  }
  // Mismos tramos de color que FutbolFantasy para el badge de probabilidad.
  function pctColor(prob) {
    if (prob >= 90) return "#4184ab";
    if (prob >= 80) return "#41ab58";
    if (prob >= 60) return "#ebcc34";
    if (prob >= 40) return "#cf8236";
    return "#808080";
  }
  // Escala oficial de futbolfantasy.com para el % de probabilidad de jugar
  // (de donde sacamos la mayoría de estos datos). Se usa como tooltip en
  // cada badge de % para que se entienda qué significa de verdad el número,
  // no solo el porcentaje suelto.
  const PROB_SCALE = [
    [99, "Titularidad confirmada por el entrenador"],
    [95, "Titularísimo salvo lesión de última hora"],
    [90, "Titularísimo. Una rotación de cada diez partidos"],
    [80, "Titular: riesgo de 1 de 5 de rotar"],
    [70, "Límite de la duda. Titular con miedo"],
    [60, "En duda, pero con ligera ventaja"],
    [50, "Duda en igualdad de condiciones con otros competidores"],
    [40, "Suplente, pero entre los favoritos de ser titular"],
    [30, "Suplente, con opciones de ser titular"],
    [20, "Suplente con pocas opciones de ser titular"],
    [10, "Suplente habitual, juega uno de cada diez"],
    [0, "Lesionado, baja confirmada o suplencia segura"],
  ];
  function probLabel(prob) {
    const v = Number(prob);
    if (!isFinite(v)) return "";
    for (const [th, label] of PROB_SCALE) if (v >= th) return label;
    return PROB_SCALE[PROB_SCALE.length - 1][1];
  }
  function probTitle(prob) { return prob != null ? prob + "% · " + probLabel(prob) : ""; }
  // Botón "?" compacto que despliega la escala completa — para poner junto
  // a los badges de % en las secciones con más jugadores a la vista, ya que
  // en móvil no hay hover que muestre el title="" de cada badge suelto.
  function probLegendBtn() {
    const wrap = el("div", "prob-legend-wrap");
    const btn = el("button", "prob-legend-btn", "ℹ️ ¿Qué significa el %?");
    btn.type = "button";
    const panel = el("div", "prob-legend-panel hidden");
    PROB_SCALE.forEach(([th, label]) => {
      const row = el("div", "prob-legend-row");
      const pct = el("span", "prob-legend-pct", th + "%");
      pct.style.color = pctColor(th);
      row.appendChild(pct);
      row.appendChild(el("span", "prob-legend-txt", label));
      panel.appendChild(row);
    });
    btn.addEventListener("click", () => panel.classList.toggle("hidden"));
    wrap.appendChild(btn);
    wrap.appendChild(panel);
    return wrap;
  }
  function renderPitch(t, crest) {
    const col = el("div", "alin-teamcol");
    const th = el("div", "alin-tcolhead");
    if (crest) { const im = el("img"); im.src = crest; im.alt = ""; im.loading = "lazy"; th.appendChild(im); }
    th.appendChild(el("span", null, t.name || ""));
    if (t.formation) th.appendChild(el("span", "alin-form", t.formation));
    col.appendChild(th);
    const box = el("div", "alin-pitch");
    const groups = { Portero: [], Defensa: [], Mediocampista: [], Delantero: [] };
    (t.starters || []).forEach((p) => { groups[posGroup(p.pos)].push(p); });
    // Banquillo agrupado por posición y ordenado por probabilidad, para sugerir
    // el "jugador probable" (recambio) de cada titular dentro de su misma línea.
    const benchPool = { Portero: [], Defensa: [], Mediocampista: [], Delantero: [] };
    (t.bench || []).forEach((p) => { benchPool[posGroup(p.pos)].push(p); });
    Object.keys(benchPool).forEach((k) => benchPool[k].sort((a, b) => (b.prob == null ? -1 : b.prob) - (a.prob == null ? -1 : a.prob)));
    [["Delantero", 15], ["Mediocampista", 41], ["Defensa", 67], ["Portero", 88]].forEach((band) => {
      const arr = groups[band[0]];
      if (!arr.length) return;
      const n = arr.length;
      // Margen interior: el badge de probabilidad sobresale hacia la izquierda
      // de cada jugador, así que necesitan hueco de sobra para no quedar
      // cortados por el borde del campo. Con 4 jugadores en línea (ej. un
      // 4-4-2) o con 5 o más (ej. un 4-5-1), las fotos a tamaño normal quedan
      // pegadas unas a otras, así que se reducen progresivamente (y por tanto
      // necesitan menos margen) para que quepan separadas.
      const sizeClass = n >= 5 ? "tight" : n === 4 ? "semi" : "";
      const inset = n >= 5 ? 13 : n === 4 ? 16 : 20;
      const span = 100 - inset * 2;
      const step = n > 1 ? span / (n - 1) : 0;
      arr.forEach((p, i) => {
        const x = n > 1 ? (inset + i * step) : 50;
        const pl = el("div", "alin-pl" + (sizeClass ? " alin-pl-" + sizeClass : ""));
        pl.style.left = x + "%";
        pl.style.top = band[1] + "%";
        const ph = el("div", "alin-pimg");
        if (p.photo) { const im = el("img"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; ph.appendChild(im); }
        if (p.probE != null) ph.appendChild(probPar(p, "alin-pct2"));
        else if (p.prob != null && p.prob < 100) {
          const pct = el("span", "alin-pct", p.prob + "%");
          pct.style.borderColor = pctColor(p.prob);
          pct.title = probTitle(p.prob);
          ph.appendChild(pct);
        }
        pl.appendChild(ph);
        pl.appendChild(el("div", "alin-pname", p.last || p.name));
        pl.dataset.subn = p.full || p.name; if (p.team) pl.dataset.subc = p.team;
        if (subsData) decorarSubs(); else cargarSubs();
        // Solo se muestra el recambio cuando el titular no tiene la plaza asegurada
        // (probabilidad del 60% o menos); si está prácticamente fijo, no aporta,
        // y dejamos ese hueco del banquillo disponible para otro titular con duda.
        // (<=60 y no <60: hay titulares justo al 60% exacto, como Adeyemi en el
        // Barça con Gordon de recambio al 50%, que también deben mostrar recambio).
        // El portero es la excepción: solo suele haber un suplente claro (el
        // segundo portero), así que interesa verlo siempre debajo del titular
        // aunque este tenga la titularidad prácticamente asegurada (ej. Dituro
        // 70% en el Elche con Diturbe 30% como único recambio).
        if (p.prob != null && (band[0] === "Portero" || p.prob <= 60)) {
          // En una misma posición puede haber más de un suplente con opciones
          // reales (no siempre uno solo), así que se cogen hasta 2 del
          // banquillo de esa posición en vez de uno único.
          const alts = [];
          for (let k = 0; k < 2; k++) {
            const a = benchPool[band[0]].shift();
            if (a) alts.push(a);
          }
          alts.forEach((alt) => {
            const altEl = el("div", "alin-palt", alt.last || alt.name);
            altEl.title = "Probable recambio: " + (alt.full || alt.name);
            altEl.addEventListener("click", (ev) => { ev.stopPropagation(); openPlayerByName(alt.full || alt.name); });
            pl.appendChild(altEl);
          });
        }
        pl.addEventListener("click", () => openPlayerByName(p.full || p.name));
        box.appendChild(pl);
      });
    });
    col.appendChild(box);
    if (t.bench && t.bench.length) col.appendChild(renderBench(t.bench));
    return col;
  }
  // La "alineación probable" de un partido ya no vive en una pestaña propia:
  // se abre como una ficha modal (igual que la ficha de un jugador) al pinchar
  // el partido en la franja de jornada, tanto desde Inicio como desde Mercado.
  // ---------- Página de partido (/fantasy/guiafantasy/partido/<slug>) ----------
  function matchSlug(home, away) {
    return stripAccents(String(home + "-" + away).toLowerCase()).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  // Botones "Ver alineaciones probables X – Y" dentro de las noticias: llevan a la página del partido
  function wireCvBtns(root) {
    root.querySelectorAll(".cv-btn").forEach((b) => {
      const h = b.dataset.h, a = b.dataset.a;
      b.setAttribute("role", "link"); b.tabIndex = 0;
      const go = async (e) => {
        e.preventDefault(); e.stopPropagation();
        let home = h, away = a, jn = "";
        try {
          const jr = await (await fetch(API + "/jornada")).json();
          const ms = (jr && jr.matches) || [];
          const f = ms.find((m) => teamCanon(m.home) === teamCanon(h) && teamCanon(m.away) === teamCanon(a));
          if (f) { home = f.home; away = f.away; jn = jr.matchday || ""; }
        } catch (x) {}
        location.href = "/fantasy/guiafantasy/partido/" + matchSlug(home, away) + (jn ? "?j=" + encodeURIComponent(jn) : "");
      };
      b.addEventListener("click", go);
      b.addEventListener("keydown", (e) => { if (e.key === "Enter") go(e); });
    });
  }
  // "Estadísticas Fantasy del X - Y" al final de las noticias → "Estadísticas FotMob", que lleva al partido en nuestra web (Edu 02/11)
  function wireStatsLinks(root) {
    const re = /^Estad[ií]sticas\s+Fantasy\s+del\s+(.+?)\s+[-–]\s+(.+)$/i;
    const hit = (n) => re.test((n.textContent || "").replace(/\s+/g, " ").trim());
    const nodes = Array.from(root.querySelectorAll("p, a, li, h2, h3, h4, div, span, strong, b")).filter((n) => hit(n) && !Array.from(n.children).some(hit));
    nodes.forEach((n) => {
      const m = (n.textContent || "").replace(/\s+/g, " ").trim().match(re);
      if (!m) return;
      const h = m[1].trim(), a = m[2].trim();
      const link = el("a", "fm-stats-link", "Estadísticas FotMob");
      link.href = "/fantasy/guiafantasy/directo/" + matchSlug(h, a);
      link.addEventListener("click", async (e) => {
        e.preventDefault(); e.stopPropagation();
        let home = h, away = a, jn = "";
        try {
          const jr = await (await fetch(API + "/jornada")).json();
          const f = ((jr && jr.matches) || []).find((x) => teamCanon(x.home) === teamCanon(h) && teamCanon(x.away) === teamCanon(a));
          if (f) { home = f.home; away = f.away; jn = jr.matchday || jr.jornada || ""; }
        } catch (x) {}
        location.href = "/fantasy/guiafantasy/directo/" + matchSlug(home, away) + "?t=" + encodeURIComponent("Alineación") + (jn ? "&j=" + encodeURIComponent(jn) : "");
      });
      const up = n.closest("a");
      const target = up && up !== n ? up : n;
      target.innerHTML = ""; target.removeAttribute("href"); target.appendChild(link);
    });
  }
  function mpPos(pos) {
    const p = String(pos || "").toLowerCase();
    if (p.indexOf("porter") >= 0) return ["PT", "pt"];
    if (p.indexOf("defens") >= 0) return ["DF", "df"];
    if (p.indexOf("delan") >= 0) return ["DL", "dl"];
    if (p.indexOf("med") >= 0 || p.indexOf("centro") >= 0) return ["MD", "md"];
    return ["", "x"];
  }
  // Equipo canónico para comparar "Barça" con "Barcelona", "Atleti" con "Atlético de Madrid"...
  // La tabla de clubes vive en UN solo sitio: /fantasy/teams.js (EduTeams).
  // Aquí queda solo un respaldo por si ese script no cargara (no debe pasar).
  function teamCanon(t) {
    if (window.EduTeams) return window.EduTeams.canon(t);
    return stripAccents(String(t || "").toLowerCase()).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  }
  // Enlace al club: cualquier escudo o nombre de equipo lleva a /equipos/<club> (salvo en los partidos "vs")
  function clubHref(t) {
    if (window.EduTeams) return window.EduTeams.href(t);
    return "";
  }
  function clubLink(node, team) {
    const h = clubHref(team);
    if (!node || !h) return node;
    node.classList.add("club-link");
    node.setAttribute("role", "link");
    node.tabIndex = 0;
    node.title = team;
    const go = (e) => {
      e.stopPropagation(); e.preventDefault();
      try { sessionStorage.setItem("scrollBack:" + location.pathname, String(window.scrollY || 0)); } catch (x) {}
      location.href = h;
    };
    node.addEventListener("click", go);
    node.addEventListener("keydown", (e) => { if (e.key === "Enter") go(e); });
    return node;
  }
  // Escudo de la cabecera de una alineación (alineacion.js): lleva a la página del club
  function cardClub(card, team) { try { const i = card && card.querySelector(".al-head img"); if (i) clubLink(i, team); } catch (e) {} return card; }
  // Jornadas que ha JUGADO cada equipo (partidos terminados). Los 5 puntos de "fitness" son de los
  // últimos 5 partidos jugados, así que si un partido se suspende/aplaza (Rayo–Athletic) esa jornada
  // no cuenta y las etiquetas J deben saltársela.
  let playedJ = null, oppJ = {}, anFormaRender = null;
  // Partidos de la plantilla con puntos YA publicados por Futmondo: el que más partidos suma entre los jugadores del equipo.
  // Cuando un partido acaba, Futmondo tarda un rato en dar los puntos; mientras tanto el último partido
  // terminado NO cuenta (si no, los puntos del partido anterior saldrían con la J nueva).
  let pubMap = null, pubSrc = null;
  function teamPub(team) {
    const src = (all && all.length) ? all : pltPlayers;
    if (!src || !src.length) return 0;
    if (pubSrc !== src) {
      pubMap = {}; pubSrc = src;
      src.forEach((p) => { const k = teamCanon(p.team), m = Number(p.matches) || 0; if (m > (pubMap[k] || 0)) pubMap[k] = m; });
    }
    return pubMap[teamCanon(team)] || 0;
  }
  function jLab(team, len, k) {
    const l = playedJ && playedJ[teamCanon(team)];
    if (!l) return 0; // sin las jornadas jugadas reales no se inventa la J
    const n = Math.min(l.length, teamPub(team) || l.length);
    if (n < len) return 0;
    return l[n - 1 - k];
  }
  function dateKey(d, t) {
    const a = String(d || "").split("/").map(Number);
    const hm = String(t || "0:0").replace(":", "") * 1 || 0;
    return (((a[1] >= 7 ? a[1] : a[1] + 12) || 0) * 100 + (a[0] || 0)) * 10000 + hm;
  }
  let playedJBusy = false, liveJ = {};
  async function ensurePlayedJ() {
    if (playedJ || playedJBusy) return;
    playedJBusy = true;
    try {
      const jr = await (await fetch(API + "/jornada")).json();
      const cur = Number(jr && jr.matchday) || 0;
      if (!cur) return;
      const m = {};
      liveJ = {};
      ((jr && jr.matches) || []).forEach((x) => { if (x.live && x.live.state === "live") [x.home, x.away].forEach((t) => { liveJ[teamCanon(t)] = cur; }); });
      const rs = await Promise.all(Array.from({ length: cur }, (_, i) => i + 1).map((n) =>
        n === cur ? Promise.resolve({ n, ms: (jr && jr.matches) || [] }) :
        fetch(API + "/jornada?jornada=" + n).then((r) => r.json()).then((j) => ({ n, ms: (j && j.matches) || [] })).catch(() => null)));
      if (rs.some((x) => !x || !x.ms.length)) return; // si falta alguna jornada, mejor no inventar
      rs.sort((a, b) => a.n - b.n).forEach((r) => r.ms.forEach((x) => {
        if (x.live && x.live.state === "final") [x.home, x.away].forEach((t) => {
          const k = teamCanon(t); (m[k] = m[k] || []).push({ n: r.n, k: dateKey(x.date, x.time) });
          const isH = t === x.home;
          const sm = x.live.score && String(x.live.score).match(/(\d+)\s*-\s*(\d+)/);
          (oppJ[k] = oppJ[k] || {})[r.n] = { rival: isH ? x.away : x.home, home: isH, crest: isH ? x.awayCrest : x.homeCrest, ga: sm ? (isH ? +sm[2] : +sm[1]) : null };
        });
      }));
      // Futmondo ordena los últimos partidos por FECHA, no por nº de jornada (un partido aplazado se juega antes o después).
      Object.keys(m).forEach((k) => { m[k] = m[k].sort((a, b) => a.k - b.k).map((e) => e.n); });
      playedJ = m;
      try { if (anFormaRender) anFormaRender(); } catch (e) {}
      try { renderRachas(); } catch (e) {}
      try { if (typeof clausApply === "function") clausApply(); } catch (e) {}
      try { if (pltInit && pltPlayers.length) renderPltList(); } catch (e) {}
      try { if (rtbInit) renderRentables(); } catch (e) {}
    } catch (e) {} finally { playedJBusy = false; }
  }
  function marketInfo(name, team) {
    const norm = (s) => stripAccents(String(s || "").toLowerCase()).replace(/\s+/g, " ").trim();
    let q = norm(name);
    if (team) {
      const tc = teamCanon(team);
      const sub = (all || []).filter((x) => teamCanon(x.team) === tc);
      if (sub.length) {
        const prev = all; all = sub;
        try {
          let r = marketInfo(name);
          if (!r) { // un apellido largo en común dentro de la plantilla ("González de Zárate" / "Urko González"), si es único
            const qt = q.split(/\s+/).filter((w) => w.length >= 5);
            const c = sub.filter((x) => norm(x.name).split(/\s+/).some((w) => w.length >= 5 && qt.indexOf(w) >= 0));
            if (c.length === 1) r = c[0];
          }
          return r;
        } finally { all = prev; }
      }
    }
    if (q === "alexander-arnold" || q === "alexander arnold" || q === "trent alexander-arnold") q = "trent";
    if (!all || !all.length || !q) return null;
    const last = q.split(/\s+/).pop();
    return all.find((x) => norm(x.name) === q)
      || all.find((x) => { const xn = norm(x.name); return xn.length >= 3 && (q.indexOf(xn) >= 0 || xn.indexOf(q) >= 0); })
      || all.find((x) => { const xn = norm(x.name); return last.length >= 4 && xn.split(/\s+/).pop() === last; })
      // Apodos/cortes: "Chupe" (Comuniate) vs "Chupete" (Futmondo).
      || all.find((x) => { const xn = norm(x.name).replace(/\s+/g, ""); return last.length >= 5 && (xn.indexOf(last) === 0 || last.indexOf(xn) === 0); })
      // Apodo dentro del nombre largo: "Adrián de la Fuente" -> "Dela" (sin espacios)
      || (() => { const qs = q.replace(/\s+/g, ""); const c = all.filter((x) => { const xn = norm(x.name).replace(/\s+/g, ""); return xn.length >= 4 && qs.length > xn.length && qs.indexOf(xn) >= 0; }); return c.length === 1 ? c[0] : null; })()
      // Una letra de diferencia en el apellido ("Brugui" / "Brugué"), solo si es único
      || (() => {
        const lev = (a, b) => { if (Math.abs(a.length - b.length) > 1) return 9; const d = []; for (let i = 0; i <= a.length; i++) { d[i] = [i]; } for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
        if (last.length < 5) return null;
        const c = all.filter((x) => { const xl = norm(x.name).split(/\s+/).pop(); return xl.length >= 5 && xl[0] === last[0] && lev(xl, last) <= 1; });
        return c.length === 1 ? c[0] : null;
      })()
      || null;
  }
  const MPC = { PT: "pt", DF: "df", MD: "md", DL: "dl" };
  function mpEv(hl, min) {
    const wrap = el("span", "mpage-ev");
    (hl || []).forEach((h) => {
      let t = "", cls = "";
      if (/fa-circle/.test(h.ico)) { if (/danger/i.test(h.cls)) { t = "P.P."; cls = "own"; } else { t = "G"; cls = "goal"; } }
      else if (/arrow-circle-up/.test(h.ico)) { t = "G"; cls = "goal"; }
      else if (/arrow-circle-down/.test(h.ico)) { t = "F"; cls = "miss"; }
      else if (/arrow-right/.test(h.ico)) { t = "A"; cls = "assist"; }
      else if (/fa-square/.test(h.ico)) { if (/danger|red|ff0000/i.test(h.cls)) { t = "R"; cls = "red"; } else { t = "Y"; cls = "yel"; } }
      else if (/sign-in/.test(h.ico)) { t = "IN"; cls = "in"; }
      else if (/sign-out/.test(h.ico)) { t = "OUT"; cls = "out"; }
      else if (/fa-star/.test(h.ico)) { t = "★"; cls = "ideal"; }
      if (t) wrap.appendChild(el("span", "mpage-evb " + cls, t));
    });
    return wrap;
  }
  // ---------- Campo con la alineación (confirmada o probable) ----------
  // En la página de partido el campo reutiliza las clases del campo de
  // "alineaciones" (.alin-pitch, .alin-pl...) para verse igual que en el
  // resto de la web; encima de cada jugador se pintan sus puntos Futmondo
  // (prensa) y sus goles/asistencias/tarjetas, emparejando por apellido con
  // los jugadores que devuelve /detallepartido (tabla PUNTOS de Comuniate).
  const XI_FILLER = ["de", "del", "la", "cf", "fc", "club", "sad", "sd", "ud", "rcd", "rc", "balompie", "c", "f"];
  function xiWords(s) {
    return stripAccents(String(s || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").split(/\s+/)
      .filter((w) => w && XI_FILLER.indexOf(w) < 0)
      .map((w) => ({ barca: "barcelona", atleti: "atletico", santander: "racing" }[w] || w));
  }
  function xiScore(a, b) {
    const A = xiWords(a), B = xiWords(b);
    let s = 0;
    A.forEach((w) => { if (B.indexOf(w) >= 0) s++; });
    return s;
  }
  function findXiMatch(list, home, away) {
    let best = null, bs = 0;
    (list || []).forEach((it) => {
      const s = xiScore(it.home && it.home.name, home) + xiScore(it.away && it.away.name, away);
      if (s > bs) { bs = s; best = it; }
    });
    return bs >= 2 ? best : null;
  }
  // Portero según cómo venga la posición: «PT», «PO», «GK» o «Portero» (las tablas de puntos y el once oficial no usan la misma)
  const esPorteroPos = (q) => q === "pt" || q === "po" || q === "gk" || /porter|goalkeeper/.test(q);
  function xiGroups(side) {
    const g = { portero: [], defensas: [], medios: [], delanteros: [] };
    if (side.portero || side.defensas || side.medios || side.delanteros) {
      ["portero", "defensas", "medios", "delanteros"].forEach((k) => (side[k] || []).forEach((p) => g[k].push(p)));
    } else {
      (side.starters || []).forEach((p) => {
        const q = stripAccents(String(p.pos || "").toLowerCase()).trim();
        if (esPorteroPos(q)) g.portero.push(p);
        else if (q === "df" || /defens|central|lateral|carrilero/.test(q)) g.defensas.push(p);
        else if (q === "md" || q === "cen" || /medio|centro|pivote|interior/.test(q)) g.medios.push(p);
        else if (q === "dl" || /delant|extremo|punta/.test(q)) g.delanteros.push(p);
        else g.medios.push(p);
      });
    }
    return g;
  }
  function xiEvIndex(list) {
    return (list || []).map((p) => {
      const key = stripAccents(String(p.name || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").trim();
      return { key, last: key.split(/\s+/).pop() || "", p };
    });
  }
  function xiFindEv(idx, name) {
    const q = stripAccents(String(name || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").trim();
    if (!q) return null;
    const last = q.split(/\s+/).pop();
    const hit = idx.find((x) => x.key === q)
      || idx.find((x) => last.length >= 3 && x.last === last)
      || idx.find((x) => x.key.length >= 4 && (x.key.indexOf(q) >= 0 || q.indexOf(x.key) >= 0))
      || idx.find((x) => last.length >= 4 && (x.key.indexOf(last) >= 0 || x.last.indexOf(last) >= 0));
    return hit ? hit.p : null;
  }
  // Convierte un once en grupos (portero/defensas/medios/delanteros) a la lista
  // "starters" que entiende alineacion.js. Sin fotos de Comuniate: la foto sale
  // de Futmondo (cruce por nombre) o, si falta, de futbolfantasy.
  function xiToStarters(side, photoMap, keepPhoto) {
    const g = xiGroups(side);
    const POS = { portero: "Portero", defensas: "Defensa", medios: "Mediocampista", delanteros: "Delantero" };
    const starters = [];
    ["portero", "defensas", "medios", "delanteros"].forEach((k) => (g[k] || []).forEach((p) => {
      starters.push({ name: p.name, full: p.full || p.name, alt: p.alt || ffFullFor(photoMap, p.full || p.name), pos: POS[k], photo: (keepPhoto && p.photo) || ffPhotoFor(photoMap, p.full || p.name) || "", y: p.y });
    }));
    return { starters, bench: [], formation: [g.defensas.length, g.medios.length, g.delanteros.length].join("-") };
  }
  let mpTeams = { home: "", away: "" }, mpCambios = [], mpPairs = [], mpReds = [], mpGm = null, mpConf = null, mpLive = false, mpPtsPre = {};
  function mpNewCard(side, name, crest, subtitle, mode, photoMap, bench) {
    return cardClub(window.EduAlineacion.card(xiToStarters(side, photoMap, mode === "played"), name, crest, subtitle, all, mode, bench), name);
  }
  function mpXiTeam(side, crest, evIdx, showPts) {
    const col = el("div", "alin-teamcol mpage-xi-team");
    const th = el("div", "alin-tcolhead mpage-xi-head");
    if (crest) { const im = el("img"); im.src = crest; im.alt = ""; im.loading = "lazy"; th.appendChild(im); }
    th.appendChild(el("span", null, side.name || ""));
    const g = xiGroups(side);
    const form = side.formation || [g.defensas.length, g.medios.length, g.delanteros.length].join("-");
    if (form && form !== "0-0-0") th.appendChild(el("span", "alin-form", form));
    col.appendChild(th);
    const pitch = el("div", "alin-pitch");
    [["delanteros", 15], ["medios", 41], ["defensas", 67], ["portero", 88]].forEach((band) => {
      const arr = g[band[0]];
      if (!arr.length) return;
      const n = arr.length;
      const sizeClass = n >= 5 ? "tight" : n === 4 ? "semi" : "";
      const inset = n >= 5 ? 13 : n === 4 ? 16 : 20;
      const span = 100 - inset * 2;
      const step = n > 1 ? span / (n - 1) : 0;
      arr.forEach((p, i) => {
        const ev = evIdx ? xiFindEv(evIdx, p.name) : null;
        const pl = el("div", "alin-pl mpage-xipl" + (sizeClass ? " alin-pl-" + sizeClass : ""));
        pl.style.left = (n > 1 ? (inset + i * step) : 50) + "%";
        pl.style.top = band[1] + "%";
        const ph = el("div", "alin-pimg mpage-xiimg");
        if (p.photo) { const im = el("img"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); ph.appendChild(im); }
        else ph.classList.add("empty");
        if (p.probE != null) ph.appendChild(probPar(p, "alin-pct2"));
        else if (p.prob != null && p.prob < 100) {
          const pct = el("span", "alin-pct", p.prob + "%");
          pct.style.borderColor = pctColor(p.prob);
          pct.title = probTitle(p.prob);
          ph.appendChild(pct);
        }
        // Puntos: en el partido ya jugado se pintan los de MI liga Futmondo
        // (llegan después, en /puntos; el "–" es el hueco hasta entonces).
        // Antes se pintaban los de la tabla PRENSA de Comuniate, que no
        // cuadran con los de la liga (p.ej. Lamine 6 vs 10).
        if (showPts) {
          const pts = el("span", "mpage-xpts", "–");
          pts.setAttribute("data-full", p.full || p.name || "");
          pts.title = "Puntos de mi liga Futmondo";
          ph.appendChild(pts);
        }
        pl.appendChild(ph);
        pl.appendChild(el("div", "alin-pname", p.last || p.name));
        pl.dataset.subn = p.full || p.name; if (p.team) pl.dataset.subc = p.team;
        if (subsData) decorarSubs(); else cargarSubs();
        if (ev && ev.hl && ev.hl.length) {
          const evs = mpEv(ev.hl, ev.min);
          evs.classList.add("mpage-xev");
          pl.appendChild(evs);
          if (ev.min) pl.appendChild(el("span", "mpage-xmin", ev.min + "'"));
        }
        pl.addEventListener("click", () => openPlayerByName(p.full || p.name));
        pitch.appendChild(pl);
      });
    });
    col.appendChild(pitch);
    if (side.bench && side.bench.length) col.appendChild(renderBench(side.bench, "Banquillo"));
    return col;
  }
  // Fotos recortadas de FutbolFantasy por equipo (clave = nombre normalizado
  // completo; también se busca por apellido).
  function xiPhotoMap(side) {
    const map = {}, fulls = {};
    [].concat((side && side.starters) || [], (side && side.bench) || []).forEach((p) => {
      if (!p || !p.photo) return;
      const key = stripAccents(String(p.full || p.name || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").trim();
      if (key) { map[key] = p.photo; fulls[key] = String(p.full || p.name || ""); }
    });
    // Nombre completo de futbolfantasy de cada clave (no enumerable para no mezclarse con las claves)
    Object.defineProperty(map, "__full", { value: fulls, enumerable: false });
    return map;
  }
  function ffKeyFor(map, name) {
    const q = stripAccents(String(name || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").trim();
    if (!q || !map) return "";
    if (map[q]) return q;
    const last = q.split(/\s+/).pop();
    if (last.length < 4) return "";
    const keys = Object.keys(map);
    const exact = keys.find((k) => k.split(/\s+/).pop() === last);
    if (exact) return exact;
    // Nombre suelto que es una palabra del nombre completo (Johaneko → Johaneko Louis-Jean)
    const word = keys.filter((k) => k.split(/\s+/).indexOf(last) >= 0);
    if (word.length === 1) return word[0];
    // Pequeñas diferencias de una letra (Elliot vs Elliott).
    const pref = keys.find((k) => {
      const kl = k.split(/\s+/).pop();
      return kl.length >= 4 && Math.abs(kl.length - last.length) <= 1 && (kl.indexOf(last) === 0 || last.indexOf(kl) === 0);
    });
    return pref || "";
  }
  function ffPhotoFor(map, name) { const k = ffKeyFor(map, name); return k ? map[k] : ""; }
  // Nombre completo (p. ej. "Iñaki Williams" para "Williams") para cruzar con la cara de Futmondo
  function ffFullFor(map, name) { const k = ffKeyFor(map, name); return (k && map.__full && map.__full[k]) || ""; }
  // Jugadores que acabaron jugando el partido (tabla PUNTOS de Comuniate):
  // titulares = sin evento de entrada; suplentes que salieron = con "IN".
  function xiFinishedSide(name, crest, list, photoMap, conf) {
    // Formación real (alineación confirmada): fila de cada titular según dónde jugó de verdad
    let cg = null;
    if (conf) { cg = xiGroups(conf); if (!(cg.defensas.length + cg.medios.length + cg.delanteros.length >= 8)) cg = null; }
    const nT = (x) => stripAccents(String(x || "")).replace(/[^a-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
    const sameC = (a, b) => { const p = nT(a), q = nT(b); if (!p.length || !q.length) return false; return p.every((t) => q.indexOf(t) >= 0) || q.every((t) => p.indexOf(t) >= 0) || (p[p.length - 1].length >= 4 && p[p.length - 1] === q[q.length - 1]); };
    // Fila real de un jugador según el once oficial. Antes: la primera fila donde el apellido coincidía, y «Iñaki Williams» caía en la fila de
    // «Nico Williams» (4-6-0). Ahora se prueba por exactitud: nombre igual → palabras contenidas → solo el apellido, y ese solo si es único en el once.
    const rowInfo = (nm) => {
      if (!cg) return null;
      const todos = [];
      ["defensas", "medios", "delanteros"].forEach((k) => cg[k].forEach((c) => todos.push({ k, i: todos.length, n: nT(c.full || c.name) })));
      const q = nT(nm); if (!q.length) return null;
      const eq = (a, b) => a.length === b.length && a.every((t) => b.indexOf(t) >= 0);
      const cont = (a, b) => a.every((t) => b.indexOf(t) >= 0) || b.every((t) => a.indexOf(t) >= 0);
      let h = todos.filter((c) => eq(c.n, q)); if (h.length === 1) return h[0];
      h = todos.filter((c) => cont(c.n, q)); if (h.length === 1) return h[0];
      const ap = q[q.length - 1];
      if (ap.length >= 4) { h = todos.filter((c) => c.n[c.n.length - 1] === ap); if (h.length === 1) return h[0]; }
      return null; // ambiguo: mejor sin fila del once oficial (se usa la posición de la ficha) que ponerlo en la fila de otro
    };
    const rowOf = (nm) => { const r = rowInfo(nm); return r ? r.k : ""; };
    // Formación real del once oficial (FotMob, p. ej. «4-2-3-1»): si cuadra con las filas conocidas, cada titular lleva su fila exacta (y) y el campo se dibuja así
    let filasReales = null;
    if (cg && conf && /^\d(-\d){2,3}$/.test(String(conf.formation || ""))) {
      const nums = String(conf.formation).split("-").map(Number);
      if (nums.reduce((a, b) => a + b, 0) === 10 && nums[0] === cg.defensas.length && nums[nums.length - 1] === cg.delanteros.length) filasReales = nums;
    }
    const filaDe = (i) => { if (!filasReales) return null; let acc = 0; for (let r = 0; r < filasReales.length; r++) { acc += filasReales[r]; if (i < acc) return r; } return null; };
    const g = { name, crest, portero: [], defensas: [], medios: [], delanteros: [], subs: [] };
    (list || []).forEach((p) => {
      const q = stripAccents(String(p.pos || "").toLowerCase()).trim();
      const isSub = (p.hl || []).some((h) => /sign-in/.test(h.ico || ""));
      const mi = marketInfo(p.name, name);
      const o = { pos: q, name: p.name, full: p.name, alt: ffFullFor(photoMap, p.name), last: String(p.name || "").split(/\s+/).pop(), photo: ffPhotoFor(photoMap, p.name) || (mi && mi.photo) || "" };
      if (isSub) { g.subs.push(o); return; }
      const ri = esPorteroPos(q) ? null : rowInfo(p.name), cr = ri ? ri.k : "";
      if (ri && filasReales) { const fr = filaDe(ri.i); if (fr != null) o.y = 90 - fr * 20; }
      if (cr) g[cr].push(o);
      else if (esPorteroPos(q)) g.portero.push(o);
      else if (q === "df" || /defens/.test(q)) g.defensas.push(o);
      else if (q === "dl" || /delant/.test(q)) g.delanteros.push(o);
      else if (!q && mi && mi.role) { const r = String(mi.role).toLowerCase(); if (/porter/.test(r)) g.portero.push(o); else if (/defens/.test(r)) g.defensas.push(o); else if (/delant/.test(r)) g.delanteros.push(o); else g.medios.push(o); }
      else g.medios.push(o);
    });
    // Formaciones imposibles (3-6-1, 6-3-1…): la tabla de puntos clasifica a los carrileros/pivotes
    // por su ficha, no por dónde jugaron. Se lleva al reparto realista más cercano.
    if (!cg) {
      let guard = 0;
      while (guard++ < 4) {
        if (g.defensas.length >= 5 && g.medios.length <= 2 && g.delanteros.length >= 3) g.medios.unshift(g.defensas.pop());
        else if (g.defensas.length >= 6 && g.medios.length <= 4) g.medios.unshift(g.defensas.pop());
        else if (g.medios.length >= 6 && g.delanteros.length <= 1) g.delanteros.push(g.medios.pop());
        else if (g.medios.length >= 6 && g.defensas.length <= 3 && g.delanteros.length >= 2) g.defensas.push(g.medios.shift());
        else if (g.defensas.length <= 2 && g.medios.length >= 5) g.defensas.push(g.medios.shift());
        else break;
      }
    }
    g.formation = filasReales ? conf.formation : [g.defensas.length, g.medios.length, g.delanteros.length].join("-");
    return g;
  }
  function mpSubsGrid(list, evIdx) {
    const grid = el("div", "mpage-subs-grid");
    (list || []).forEach((p) => {
      const ev = evIdx ? xiFindEv(evIdx, p.name) : null;
      const c = el("div", "alin-bp mpage-subp");
      const ph = el("div", "alin-bimg mpage-xiimg");
      if (p.photo) { const im = el("img"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); ph.appendChild(im); }
      c.appendChild(ph);
      c.appendChild(el("span", "alin-bname", p.last || p.name));
      // Los puntos van en un chip al lado del nombre, no encima de la foto
      // (tapaba la cara en las fotos pequeñas del banquillo).
      const pts = el("span", "mpage-subpts", "–");
      pts.setAttribute("data-full", p.full || p.name || "");
      pts.title = "Puntos de mi liga Futmondo";
      c.appendChild(pts);
      if (ev && ev.hl && ev.hl.length) { const evs = mpEv(ev.hl, ev.min); evs.classList.add("mpage-xev"); c.appendChild(evs); }
      c.addEventListener("click", () => openPlayerByName(p.full || p.name));
      grid.appendChild(c);
    });
    return grid;
  }
  function mpSubsBlock(teamName, list, evIdx) {
    const block = el("div", "mpage-subs-block");
    block.appendChild(el("div", "mpage-subs-h", "Desde el banquillo · " + teamName));
    block.appendChild(mpSubsGrid(list, evIdx));
    return block;
  }
  async function fillMpPoints(box, d, jn) {
    if (mpLive) {
      // En directo no hay puntos: los de Futmondo llegan al acabar el partido
      box.querySelectorAll(".pl-pts[data-full], .mpage-xpts[data-full], .mpage-subpts[data-full]").forEach((e2) => e2.remove());
      return;
    }
    const idByName = {}, teamOfName = {};
    [["home", d.homePlayers], ["away", d.awayPlayers]].forEach(([sd, ps]) => (ps || []).forEach((p) => {
      const nm = p.name || "";
      if (!nm || idByName[nm] != null) return;
      const mi = marketInfo(nm, mpTeams[sd]);
      idByName[nm] = (mi && mi.id) || "";
      if (mi) teamOfName[nm] = mi;
    }));
    const ids = Object.keys(idByName).map((k) => idByName[k]).filter((x, i, a) => x && a.indexOf(x) === i);
    if (!ids.length) return false;
    let map = {};
    // Lo que el servidor ya tiene guardado se pinta al instante; solo se pregunta por los que falten
    ids.forEach((id) => { const v = mpPtsPre && mpPtsPre[id]; if (v != null && v !== "") map[id] = { p: Number(v), f: true }; });
    const need = ids.filter((id) => !map[id]);
    try {
      if (!need.length) throw new Error("completo");
      // En trozos de 8: cada petición al servidor tiene un tope de llamadas externas y con 28 jugadores de golpe fallaban la mayoría
      const chunks = []; for (let i = 0; i < need.length; i += 40) chunks.push(need.slice(i, i + 40));
      const rs = await Promise.all(chunks.map((c) => fetch(API + "/puntos?jornada=" + encodeURIComponent(jn) + "&ids=" + c.join(","), { cache: "no-store" }).then((x) => x.json()).catch(() => null)));
      rs.forEach((r) => { if (r && r.points) Object.keys(r.points).forEach((k) => { if (r.points[k]) map[k] = r.points[k]; }); });
      // Si algún trozo falló (el servidor limita las llamadas), se piden de nuevo los que faltan, de 4 en 4 y de uno en uno
      for (let pass = 0; pass < 2; pass++) {
        const miss = ids.filter((id) => !(map[id] && map[id].f === true));
        if (!miss.length) break;
        const size = pass === 0 ? 4 : 1;
        for (let i = 0; i < miss.length; i += size) {
          const r = await fetch(API + "/puntos?jornada=" + encodeURIComponent(jn) + "&ids=" + miss.slice(i, i + size).join(","), { cache: "no-store" }).then((x) => x.json()).catch(() => null);
          if (r && r.points) Object.keys(r.points).forEach((k) => { if (r.points[k]) map[k] = r.points[k]; });
        }
      }
    } catch (e) {}
    const arrived = Object.keys(map).some((k) => map[k] && map[k].f === true && map[k].p != null);
    box.querySelectorAll(".mpage-xpts[data-full], .mpage-subpts[data-full], .pl-pts[data-full]").forEach((el2) => {
      const id = idByName[el2.getAttribute("data-full")];
      const rec = id ? map[id] : null;
      if (rec && rec.f === true && rec.p != null) { el2.textContent = String(rec.p); el2.classList.add("on"); if (rec.p < 0) el2.classList.add("neg"); }
      else el2.remove();
    });
    // Si faltan los puntos de alguien que sí tiene ficha en Futmondo, devuelve false para que se vuelva a intentar al minuto
    const missing = ids.some((id) => !(map[id] && map[id].f === true));
    // MVP del partido: el que más puntos de Futmondo ha sacado
    try {
      const best = [];
      Object.keys(idByName).forEach((nm) => { const rec = map[idByName[nm]]; if (rec && rec.f === true && rec.p != null) best.push({ nm, p: Number(rec.p) || 0 }); });
      // Desempate: más goles y asistencias en el partido, luego el del equipo ganador
      const hlOf = {}; const gh = Number(d.score), ga = Number(d.scoreAway);
      [["h", d.homePlayers], ["a", d.awayPlayers]].forEach(([sd, ps]) => (ps || []).forEach((p) => { let g = 0, a = 0; (p.hl || []).forEach((h) => { const ic = h.ico || ""; if ((/fa-circle$/.test(ic) && !/danger/i.test(h.cls || "")) || /arrow-circle-up/.test(ic)) g++; else if (/arrow-right/.test(ic)) a++; }); hlOf[p.name] = { ga: g * 2 + a, win: sd === "h" ? (gh > ga ? 1 : 0) : (ga > gh ? 1 : 0) }; }));
      best.sort((a, b) => b.p - a.p || ((hlOf[b.nm] || {}).ga || 0) - ((hlOf[a.nm] || {}).ga || 0) || ((hlOf[b.nm] || {}).win || 0) - ((hlOf[a.nm] || {}).win || 0));
      const top = best.slice(0, 1);
      if (false && top.length && top[0].p >= 1 && !box.querySelector(".mpage-mvp")) {
        const card = el("div", "mpage-mvp");
        card.appendChild(el("div", "mvp-k", "⭐ MVP del partido"));
        const wrap = el("div", "mvp-list");
        top.forEach((x) => {
          const mi = teamOfName[x.nm] || marketInfo(x.nm) || {};
          const it = el("button", "mvp-it"); it.type = "button";
          const im = el("img"); im.alt = ""; im.src = mi.photo || "/img/avatar.svg"; im.addEventListener("error", () => { im.src = "/img/avatar.svg"; }, { once: true }); it.appendChild(im);
          const tx = el("div", "mvp-tx"); tx.appendChild(el("b", null, mi.name || x.nm));
          const sm = el("small"); if (mi.logo) { const lg = el("img"); lg.src = mi.logo; lg.alt = ""; sm.appendChild(lg); } sm.appendChild(document.createTextNode(mi.team || "")); tx.appendChild(sm);
          it.appendChild(tx);
          it.appendChild(el("span", "mvp-pts", String(x.p)));
          if (mi.id) it.addEventListener("click", () => openFicha(mi)); try { it.dataset.pid = mi.id || ""; } catch (e) {}
          wrap.appendChild(it);
        });
        card.appendChild(wrap);
        card.appendChild(el("div", "mvp-sub", "Puntos Futmondo Social"));
        const ev = box.querySelector(".mpage-ev-sum");
        if (ev) ev.insertAdjacentElement("beforebegin", card); else { const xi = box.querySelector(".mpage-xi"); if (xi) xi.insertAdjacentElement("beforebegin", card); }
      }
    } catch (e) {}
    let max = null;
    box.querySelectorAll(".mpage-xpts.on, .pl-pts.on").forEach((e2) => { const v = Number(e2.textContent) || 0; if (max == null || v > max) max = v; });
    if (max != null && max >= 6) box.querySelectorAll(".mpage-xpts.on, .pl-pts.on").forEach((e2) => { if ((Number(e2.textContent) || 0) === max) e2.classList.add("top"); });
    return arrived && !missing;
  }
  // Resumen compacto de lo más destacado: los del local a la izquierda y los del
  // visitante a la derecha. Goles, asistencias, rojas, penaltis fallados y cambios.
  function ico(name, cls) {
    const NS = "http://www.w3.org/2000/svg";
    const P = { cal: "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z", clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z", bolt: "M13 3 5 13.5h6L10 21l8-10.5h-6L13 3z", arrow: "M5 12h14M13 6l6 6-6 6", ball: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l3.5 2.5-1.3 4h-4.4l-1.3-4L12 8z" };
    const sv = document.createElementNS(NS, "svg");
    sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("class", "ic " + (cls || "")); sv.setAttribute("aria-hidden", "true");
    sv.setAttribute("fill", "none"); sv.setAttribute("stroke", "currentColor"); sv.setAttribute("stroke-width", "1.8"); sv.setAttribute("stroke-linecap", "round"); sv.setAttribute("stroke-linejoin", "round");
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", P[name]); sv.appendChild(p); return sv;
  }
  function icoTxt(name, txt, cls) { const s = el("span", cls || "ic-txt"); s.appendChild(ico(name)); s.appendChild(document.createTextNode(txt)); return s; }
  function haIcon(home) {
    const NS = "http://www.w3.org/2000/svg";
    const sv = document.createElementNS(NS, "svg");
    sv.setAttribute("viewBox", "0 0 24 24"); sv.setAttribute("class", "ffx-ha " + (home ? "h" : "a")); sv.setAttribute("aria-label", home ? "En casa" : "Fuera");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", home ? "M12 3.2 2.8 11.4a1 1 0 0 0 .7 1.7H5V20a1 1 0 0 0 1 1h4v-5.5h4V21h4a1 1 0 0 0 1-1v-6.9h1.5a1 1 0 0 0 .7-1.7L12 3.2z" : "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z");
    if (!home) p.setAttribute("transform", "rotate(45 12 12)");
    sv.appendChild(p); return sv;
  }
  function buildEvents(m, d) {
    const rows = [];
    const minOf = (t) => { const x = String(t || "").match(/\(?(\d+)(?:\+(\d+))?'\)?/); return x ? Number(x[1]) + (x[2] ? Number(x[2]) / 100 : 0) : 999; };
    const clean = (t) => String(t || "").replace(/\(?\d+(?:\+\d+)?'\)?/g, "").replace(/\s+/g, " ").trim();
    const shortName = (x, sd) => { const mi = marketInfo(x, sd ? mpTeams[sd] : ""); return (mi && mi.name) || String(x || "").trim(); };
    [["home", d.goalsHome], ["away", d.goalsAway]].forEach((g) => (g[1] || []).forEach((x, gi) => {
      const t = String(x.text || ""); const pen = /\(p\.?\)/i.test(t), og = /\(p\.?p\.?\)|propia/i.test(t);
      const who = clean(t).replace(/\(p\.?p?\.?\)/ig, "").replace(/^[A-ZÁÉÍÓÚ]\.\s*/, "").trim();
      const q = mpGm && mpGm[g[0]] && mpGm[g[0]][gi];
      // Quién es de verdad el goleador: se cruza con los jugadores de ese equipo que tienen gol
      let nm = shortName(who, g[0]) || who;
      try {
        const nz = (v) => stripAccents(String(v || "").toLowerCase()).replace(/[^a-z ]/g, " ").trim().split(/\s+/).filter(Boolean);
        const wt = nz(who).filter((w) => w.length >= 3);
        const sc = ((g[0] === "home" ? d.homePlayers : d.awayPlayers) || []).filter((p) => (p.hl || []).some((h) => (/fa-circle$/.test(h.ico || "") && !/danger/i.test(h.cls || "")) || /arrow-circle-up/.test(h.ico || "")));
        const hit = sc.filter((p) => { const pt = nz(p.name); return wt.length && wt.every((w) => pt.some((x) => x === w || (w.length >= 3 && x.indexOf(w) === 0))); });
        if (hit.length === 1) nm = shortName(hit[0].name, g[0]) || hit[0].name;
      } catch (e) {}
      rows.push({ side: g[0], min: q ? q.m + (q.x || 0) / 100 : minOf(t), sc: q && q.sc, ico: og ? "🙈" : pen ? "🎯" : "⚽", txt: nm });
    }));
    const sameN = (x, y) => { const n = (v) => stripAccents(String(v || "")).replace(/[^a-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean); const p = n(x), q = n(y); if (!p.length || !q.length) return false; return p.every((t) => q.indexOf(t) >= 0) || q.every((t) => p.indexOf(t) >= 0) || (p[p.length - 1].length >= 4 && p[p.length - 1] === q[q.length - 1]); };
    [["home", d.homePlayers], ["away", d.awayPlayers]].forEach((g) => {
      const goals = rows.filter((r) => r.side === g[0] && r.ico === "⚽").sort((a, b) => a.min - b.min);
      let gi = 0;
      (g[1] || []).forEach((p) => {
        (p.hl || []).forEach((h) => {
          if ((/fa-square/.test(h.ico || "") && /danger|red|ff0000/i.test(h.cls || "")) || /doble-amarilla|square-roja/i.test(h.ico || "")) {
            const rd = (mpReds || []).find((x) => sameN(x.name, p.name));
            rows.push({ side: g[0], min: rd ? rd.min + (rd.x || 0) / 100 : 998, ico: "🟥", txt: shortName(p.name, g[0]) });
          }
          else if (/arrow-circle-down/.test(h.ico || "")) rows.push({ side: g[0], min: 997, ico: "❌", txt: shortName(p.name, g[0]) });
          else if (/arrow-right/.test(h.ico || "")) rows.push({ side: g[0], min: 996, ico: "👟", txt: shortName(p.name, g[0]), assist: true });
        });
      });
      // Minuto de cada asistencia: se empareja con los goles del equipo, por orden
      const as = rows.filter((r) => r.side === g[0] && r.assist);
      as.forEach((r, i) => { if (as.length <= goals.length && goals[i]) { r.min = goals[i].min + 0.001; goals[i].by = r.txt; r.merged = true; } });
    });
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i].merged) rows.splice(i, 1);
    // Cambios del mismo equipo y minuto: una sola tarjeta con varias parejas
    const subG = {};
    mpPairs.forEach((c) => { const k = c.side + "|" + Math.floor(c.min); if (!subG[k]) { subG[k] = { side: c.side, min: c.min + (c.x || 0) / 100 + 0.002, sub: true, pairs: [] }; rows.push(subG[k]); } subG[k].pairs.push(c); });
    const nSubs = mpPairs.length;
    if (!rows.length) return null;
    rows.sort((a, b) => a.min - b.min);
    const box = el("section", "mpage-ev-sum");
    box.appendChild(el("div", "mpage-ev-title", "⭐ Lo más destacado"));
    const lbl = { "⚽": "Gol", "🎯": "Penalti", "🙈": "En propia", "🟥": "Roja", "❌": "Falló penalti", "👟": "Asistencia" };
    if (nSubs) {
      const tg = el("button", "mpage-ev-toggle", "🔄 Ver cambios (" + nSubs + ")");
      tg.type = "button";
      tg.addEventListener("click", () => { const on = box.classList.toggle("show-subs"); tg.textContent = on ? "🔄 Ocultar cambios" : "🔄 Ver cambios (" + nSubs + ")"; });
      box.appendChild(tg);
    }
    rows.forEach((r) => {
      const row = el("div", "mpage-ev-row " + r.side + (r.sub ? " is-sub" : ""));
      const mk = () => {
        if (r.sub) {
          const pill = el("div", "mpage-ev-pill sub");
          const tx = el("div", "mpage-ev-tx");
          r.pairs.forEach((c) => {
            const ln = el("div", "mpage-ev-swap");
            const i1 = el("span", "mpage-ev-in"); i1.appendChild(el("i", null, "▲")); i1.appendChild(document.createTextNode(" " + c.inN));
            const o1 = el("span", "mpage-ev-out"); o1.appendChild(el("i", null, "▼")); o1.appendChild(document.createTextNode(" " + c.outN));
            ln.appendChild(i1); ln.appendChild(o1); tx.appendChild(ln);
          });
          pill.appendChild(tx); return pill;
        }
        const pill = el("div", "mpage-ev-pill");
        pill.appendChild(el("span", "mpage-ev-ico", r.ico));
        const tx = el("div", "mpage-ev-tx");
        tx.appendChild(el("span", "mpage-ev-txt", r.txt));
        if (lbl[r.ico]) tx.appendChild(el("span", "mpage-ev-kind", lbl[r.ico] + (r.sc ? " · " + r.sc : "")));
        if (r.by) { const a2 = el("span", "mpage-ev-by"); a2.appendChild(document.createTextNode("👟 ")); a2.appendChild(el("b", null, r.by)); tx.appendChild(a2); }
        pill.appendChild(tx);
        return pill;
      };
      const L = el("div", "mpage-ev-cell l"), R = el("div", "mpage-ev-cell r");
      (r.side === "home" ? L : R).appendChild(mk());
      row.appendChild(L);
      row.appendChild(el("span", "mpage-ev-min", r.min < 900 ? (Math.floor(r.min + 1e-6) + (Math.round((r.min - Math.floor(r.min + 1e-6)) * 100) > 0 ? "+" + Math.round((r.min - Math.floor(r.min + 1e-6)) * 100) : "") + "'") : "•"));
      row.appendChild(R);
      box.appendChild(row);
    });
    return box;
  }
  function renderMatchDetail(box, m, d, jn, xi, xiKind, finished, ffData) {
    box.innerHTML = "";
    box.appendChild(backBtn("/fantasy/", "mpage-back", "Partidos"));
    const head = el("div", "mpage-top"); head.appendChild(refreshBtn());
    head.classList.add("has-stadium");
    const tl = el("div", "mpage-topline");
    tl.appendChild(el("span", "mpage-comp", "LaLiga" + (jn ? " · Jornada " + jn : "")));
    // Partido acabado: sin logos de la tele (DAZN, Movistar…) (Edu 02/11)
    const tvDone = !!finished || !!(m.live && m.live.state === "final") || /FINALIZADO|^FINAL/.test(String((d && d.state) || "").toUpperCase());
    if (m.tv && m.tv.length && !tvDone) {
      const t = el("span", "mpage-tv");
      m.tv.forEach((c) => { if (!c || !c.logo) return; const im = el("img"); im.src = c.logo; im.alt = c.name || ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); t.appendChild(im); });
      tl.appendChild(t);
    }
    head.appendChild(tl);
    try {
      window.__stImg = window.__stImg || {};
      const hk = teamCanon(m.home);
      if (window.__stImg[hk]) { head.style.setProperty("--mp-stadium", 'url("' + window.__stImg[hk] + '")'); head.classList.add("stadium-on"); }
      (window.__estP = window.__estP || fetch(API + "/estadios").then((r) => r.json()).catch(() => ({}))).then((E) => {
        const st = E && E[teamCanon(m.home)];
        if (!st || !st.img) return;
        const im = new Image();
        im.onload = () => { window.__stImg[hk] = st.img; head.style.setProperty("--mp-stadium", 'url("' + st.img + '")'); head.classList.add("stadium-on"); };
        im.src = st.img;
      });
    } catch (e) {}
    const isLive = m.live && m.live.state === "live";
    const state = isLive ? (m.live.minute || "EN JUEGO") : d.state || ((m.day || "") + " " + (m.date || "") + " " + (m.time || "")).trim();
    const mkTeam = (name, crest, cls) => { const t = el("div", "mpage-team " + cls); if (crest) { const ci = el("img", "mpage-tcrest"); ci.src = crest; ci.alt = ""; ci.decoding = "async"; t.appendChild(ci); } t.appendChild(el("span", null, name)); return clubLink(t, name); };
    const teams = el("div", "mpage-teams");
    if ((d.score != null && d.scoreAway != null) || (m.live && m.live.score && m.live.state !== "suspended")) teams.classList.add("mpage-hasscore");
    teams.appendChild(mkTeam(m.home, m.homeCrest, "home"));
    const mid = el("div", "mpage-mid");
    // Estado del partido: etiqueta (minuto en directo / descanso / final / fecha), marcador en una placa y la parte debajo
    const stTxt = String(state || "").trim(), stUp = stTxt.toUpperCase();
    const stM = stTxt.match(/^(.*?)\s*·\s*MIN\.?\s*(\d+(?:\+\d+)?)/i);
    let stKind = "date", chipTxt = stTxt, period = "";
    if (stM) { stKind = "live"; chipTxt = stM[2] + "'"; period = stM[1]; }
    else if (/DESCANSO/.test(stUp)) { stKind = "ht"; chipTxt = "Descanso"; }
    else if (/FINALIZADO|^FINAL/.test(stUp)) { stKind = "final"; chipTxt = "Final"; }
    else if (isLive || /EN JUEGO|PARTE/.test(stUp)) { stKind = "live"; chipTxt = stTxt; }
    const chip = el("div", "mpage-chip mc-" + stKind);
    if (stKind === "live") chip.appendChild(el("i", "mc-dot"));
    chip.appendChild(document.createTextNode(chipTxt));
    const scoreTxt = (d.score != null && d.scoreAway != null) ? (d.score + " - " + d.scoreAway) : (m.live && m.live.score && m.live.state !== "suspended" ? m.live.score : "vs");
    const pre = scoreTxt === "vs";
    // Antes del partido: en vez de "VS" se enseña la hora del partido (con el día encima) y, debajo, el estado de las alineaciones
    let preNote = "";
    if (pre && stKind === "date") { if (/ALINEAC|CONFIRM|PROBAB/.test(stUp)) preNote = stTxt; } else mid.appendChild(chip);
    const plate = el("div", "mpage-plate" + (pre ? " vs" : ""));
    if (pre && (m.time || m.date)) {
      plate.classList.add("pre");
      const dl = [m.day, m.date].filter(Boolean).join(" ");
      if (dl) plate.appendChild(el("div", "mpage-pre-d", dl));
      plate.appendChild(el("div", "mpage-score mpage-pre-t", m.time || "vs"));
    } else plate.appendChild(el("div", "mpage-score", scoreTxt));
    mid.appendChild(plate);
    if (period) mid.appendChild(el("div", "mpage-period", period));
    else if (preNote) { const pn = el("div", "mpage-period mpage-prenote"); pn.innerHTML = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; pn.appendChild(document.createTextNode(preNote.charAt(0) + preNote.slice(1).toLowerCase())); mid.appendChild(pn); }
    teams.appendChild(mid);
    teams.appendChild(mkTeam(m.away, m.awayCrest, "away"));
    head.appendChild(teams);
    if (isLive || mpLive) head.classList.add("mpage-top-live");
    box.appendChild(head);
    // Sin botones «En directo» ni «Puntos Futmondo» (Edu 06/12/2026)
    if (d && d.__quick) return; // pintado instantáneo: solo cabecera, el resto llega después
    const evSlot = el("div"); box.appendChild(evSlot);
    if (finished) {
      const sec = el("section", "mpage-xi mpage-xi-done");
      // En juego no se repite el título (ya lo lleva cada alineación)
      if (!mpLive) { const hd = el("div", "mpage-xi-h"); sec.appendChild(hd); } // sin el título verde "Partido finalizado" (Edu 02/11); el contenedor vacío se queda para el aviso de puntos
      const idxH = xiEvIndex(d.homePlayers), idxA = xiEvIndex(d.awayPlayers);
      const home = xiFinishedSide(m.home, m.homeCrest, d.homePlayers, xiPhotoMap(ffData && ffData.home), mpConf && mpConf.home);
      const away = xiFinishedSide(m.away, m.awayCrest, d.awayPlayers, xiPhotoMap(ffData && ffData.away), mpConf && mpConf.away);
      // Cada equipo con su campo y, debajo, los suyos que salieron del
      // banquillo (pedido por Edu).
      const useNew = !!window.EduAlineacion;
      const mkCol = (side, name, crest, rival, idx) => {
        if (!useNew) { const c = mpXiTeam(side, crest, idx, true); if (side.subs.length) c.appendChild(mpSubsBlock(name, side.subs, idx)); return c; }
        const sw = (o) => { const ev = xiFindEv(idx, o.full || o.name); const h = (ev && ev.hl) || []; const dir = h.some((x) => /sign-in/.test(x.ico || "")) ? "in" : h.some((x) => /sign-out/.test(x.ico || "")) ? "out" : ""; if (dir && ev.min) o.sw = { dir, min: ev.min };
          let g = 0, a = 0; h.forEach((x) => { const ic = x.ico || ""; if (/fa-circle$/.test(ic) && !/danger/i.test(x.cls || "")) g++; else if (/arrow-circle-up/.test(ic)) g++; else if (/arrow-right/.test(ic)) a++; });
          if (g || a) o.ev = { g, a };
          if (h.some((x) => (/fa-square/.test(x.ico || "") && /danger/i.test(x.cls || "")) || /doble-amarilla|square-roja/i.test(x.ico || ""))) o.red = true;
          return o; };
        const st = xiToStarters(side, null, true);
        st.starters.forEach(sw);
        const subsL = (side.subs || []).map(sw);
        // Quién se cambió por quién: se lee de la crónica del partido (endpoint
        // /cambios). Nada de adivinar: si no hay pareja segura no se muestra.
        const normT = (x) => stripAccents(String(x || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
        const same = (pn, sn) => { const a = normT(pn), b = normT(sn); if (!a.length || !b.length) return false; return a.every((t) => b.indexOf(t) >= 0) || (a[a.length - 1].length >= 4 && a[a.length - 1] === b[b.length - 1]); };
        const outs = st.starters.filter((o) => o.sw && o.sw.dir === "out"), ins = subsL.filter((o) => o.sw && o.sw.dir === "in");
        const P = (mpCambios || []).map((c) => ({ min: Number(c.min) || 0, x: Number(c.x) || 0, o: outs.find((x) => same(x.name, c.out)) || null, i: ins.find((x) => same(x.name, c.in)) || null })).filter((p) => p.o || p.i);
        const taken = (list) => list.map((p) => p.i).filter(Boolean);
        P.forEach((p) => { // un lado conocido y el otro no: por eliminación (mismo minuto ±1, único libre)
          if (p.o && !p.i) { const c = ins.filter((x) => taken(P).indexOf(x) < 0 && Math.abs(Number(x.sw.min) - p.min) <= 1); if (c.length === 1) p.i = c[0]; }
          if (p.i && !p.o) { const usedO = P.map((q) => q.o).filter(Boolean); const c = outs.filter((x) => usedO.indexOf(x) < 0 && Math.abs(Number(x.sw.min) - p.min) <= 1); if (c.length === 1) p.o = c[0]; }
        });
        P.forEach((p) => { if (p.o && p.i) { p.o.sw.with = [p.i]; p.i.sw.with = [p.o]; mpPairs.push({ side: name === m.home ? "home" : "away", min: p.min, x: p.x, inN: window.EduAlineacion.nameOf(p.i, name, all), outN: window.EduAlineacion.nameOf(p.o, name, all) }); } });
        const cardEl = cardClub(window.EduAlineacion.card(st, name, crest, rival, all, "played", subsL), name);
        if (mpLive) { const tt = cardEl.querySelector(".al-title"); if (tt) tt.innerHTML = "Partido <b>en juego</b>"; cardEl.classList.add("al-live"); }
        return cardEl;
      };
      const colH = mkCol(home, m.home, m.homeCrest, "vs " + m.away, idxH);
      const colA = mkCol(away, m.away, m.awayCrest, "en " + m.home, idxA);
      const pitches = el("div", "alin-pitches mpage-xipitches" + (useNew ? " al-pair" : ""));
      pitches.appendChild(colH);
      if (useNew) pitches.appendChild(el("div", "al-sep"));
      pitches.appendChild(colA);
      sec.appendChild(pitches);
      box.appendChild(sec);
    } else if (xi) {
      const sec = el("section", "mpage-xi");
      const hd = el("div", "mpage-xi-h");
      // Sin rótulo ni leyenda del %: el propio campo ya lleva su título
      hd.style.display = "none";
      sec.appendChild(hd);
      const idxH = xiEvIndex(d.homePlayers), idxA = xiEvIndex(d.awayPlayers);
      const pitches = el("div", "alin-pitches mpage-xipitches");
      if (xiKind === "confirmada" && window.EduAlineacion) {
        // Confirmada: sin % ni dudas ni recambios
        pitches.classList.add("al-pair");
        pitches.appendChild(mpNewCard(xi.home || {}, m.home, m.homeCrest, "vs " + m.away, "confirmed", xiPhotoMap(ffData && ffData.home), (ffData && ffData.home && ffData.home.bench) || []));
        pitches.appendChild(el("div", "al-sep"));
        pitches.appendChild(mpNewCard(xi.away || {}, m.away, m.awayCrest, "en " + m.home, "confirmed", xiPhotoMap(ffData && ffData.away), (ffData && ffData.away && ffData.away.bench) || []));
      } else if (xiKind === "probable" && window.EduAlineacion) {
        // Nuevo campo EduMR (alineacion.js): foto de Futmondo, % de titularidad y alternativa
        pitches.classList.add("al-pair");
        pitches.appendChild(cardClub(window.EduAlineacion.card(xi.home || {}, m.home, m.homeCrest, "vs " + m.away, all, "probable", (xi.home && xi.home.bench) || []), m.home));
        pitches.appendChild(el("div", "al-sep"));
        pitches.appendChild(cardClub(window.EduAlineacion.card(xi.away || {}, m.away, m.awayCrest, "en " + m.home, all, "probable", (xi.away && xi.away.bench) || []), m.away));
      } else {
      pitches.appendChild(mpXiTeam(xi.home || {}, (xi.home && xi.home.crest) || m.homeCrest, idxH, false));
      pitches.appendChild(mpXiTeam(xi.away || {}, (xi.away && xi.away.crest) || m.awayCrest, idxA, false));
      }
      sec.appendChild(pitches);
      box.appendChild(sec);
    } else {
    const cols = el("div", "mpage-cols");
    const col = (list) => {
      const c = el("div", "mpage-col");
      const maxP = Math.max.apply(null, (list || []).map((p) => p.pts || 0).concat([0]));
      (list || []).forEach((p) => {
        const mi = marketInfo(p.name);
        const r = el("div", "mpage-row");
        const face = el("span", "mpage-face");
        if (mi && mi.photo) { const im = el("img"); im.src = mi.photo; im.alt = ""; im.loading = "lazy"; face.appendChild(im); } else { face.classList.add("empty"); }
        r.appendChild(face);
        if (p.pos) r.appendChild(el("span", "mpage-pos " + (MPC[p.pos] || "x"), p.pos));
        r.appendChild(el("span", "mpage-name", p.name));
        r.appendChild(mpEv(p.hl, p.min));
        const pts = el("span", "mpage-pts", p.pts != null ? String(p.pts) : "–");
        if (p.pts != null && p.pts > 0 && p.pts === maxP && maxP >= 6) pts.classList.add("top");
        r.appendChild(pts);
        c.appendChild(r);
      });
      return c;
    };
    cols.appendChild(col(d.homePlayers));
    cols.appendChild(col(d.awayPlayers));
    box.appendChild(cols);
    }
  }
  // Resto de partidos de la jornada (acceso rápido, con estado y marcador en directo)
  function buildOtherMatches(ms, cur, jn) {
    const sec = el("section", "mpage-others");
    sec.appendChild(el("h3", "mpage-others-h", "⚽ Partidos de la jornada " + jn));
    const grid = el("div", "mpage-others-grid");
    (ms || []).forEach((x) => {
      const st = x.live && x.live.state;
      const card = el("a", "mo-card" + (x === cur || matchSlug(x.home, x.away) === matchSlug(cur.home, cur.away) ? " cur" : "") + (st === "live" ? " live" : st === "final" ? " fin" : ""));
      card.href = "/fantasy/guiafantasy/partido/" + matchSlug(x.home, x.away) + "?j=" + encodeURIComponent(jn);
      const lab = st === "final" ? "Finalizado" : st === "live" ? (x.live.minute || "En juego") : st === "suspended" ? "Suspendido" : [x.day, x.date].filter(Boolean).join(" ");
      card.appendChild(el("div", "mo-st", (st === "live" ? "● " : "") + lab));
      const row = el("div", "mo-row");
      const c1 = el("img"); c1.src = x.homeCrest || ""; c1.alt = x.home; c1.title = x.home; c1.loading = "lazy";
      const c2 = el("img"); c2.src = x.awayCrest || ""; c2.alt = x.away; c2.title = x.away; c2.loading = "lazy";
      row.appendChild(c1);
      row.appendChild(el("span", "mo-sc", (st === "live" || st === "final") && x.live.score ? x.live.score : st === "suspended" ? "—" : (x.time || "vs")));
      row.appendChild(c2);
      card.appendChild(row);
      grid.appendChild(card);
    });
    sec.appendChild(grid);
    return sec;
  }
  // Hora de inicio (ms) de un partido de /jornada: día "17/10" + hora "21:00" en hora de Madrid
  const LIVE_WINDOW = 2 * 24 * 3600 * 1000;
  // Banquillo real (convocatoria) según FotMob: se usa siempre que lo tenga, porque el de FutbolFantasy se queda corto
  async function fmBenchFor(m, jn) {
    try {
      const ko = kickoffMs(m); if (!ko) return null;
      const pp = {}; new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ko)).forEach((x) => { pp[x.type] = x.value; });
      const r = await (await fetch(API + "/directo?home=" + encodeURIComponent(m.home) + "&away=" + encodeURIComponent(m.away) + "&jornada=" + encodeURIComponent(jn || "") + "&date=" + pp.year + pp.month + pp.day)).json();
      const ln = r && r.fm && r.fm.lineup; if (!ln) return null;
      const mk = (t) => ((t && t.sb) || []).map((q) => ({ name: q.n, full: q.n, last: String(q.n || "").split(" ").slice(-1)[0], photo: "https://images.fotmob.com/image_resources/playerimages/" + q.id + ".png", pos: "", prob: null }));
      const h = mk(ln.h), a = mk(ln.a);
      return (h.length || a.length) ? { home: h, away: a } : null;
    } catch (e) { return null; }
  }
  // "Real Sociedad juega antes la J23 contra Real Madrid (mié 2/12 · 19:00): su once para este partido sale después."
  function antesTxt(team, a) {
    return team + " juega antes la J" + a.jornada + (a.rival ? (a.local ? " contra " : " en casa del ") + a.rival : "") + (a.cuando ? " (" + a.cuando + ")" : "") + ": su once para este partido sale después.";
  }
  function kickoffMs(m) {
    const dm = String((m && m.date) || "").match(/^(\d{1,2})\/(\d{1,2})$/), tm = String((m && m.time) || "").match(/^(\d{1,2}):(\d{2})$/);
    if (!dm || !tm) return 0;
    const now = new Date(), cands = [];
    [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].forEach((y) => {
      const guess = Date.UTC(y, Number(dm[2]) - 1, Number(dm[1]), Number(tm[1]), Number(tm[2]));
      // La hora de Madrid es UTC+1 o +2: se prueba cuál da esa hora local
      [2, 1].forEach((off) => {
        const t = guess - off * 3600000;
        const parts = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hourCycle: "h23" }).format(new Date(t));
        // es-ES no siempre respeta "2-digit" ("2/12, 19:00"): se compara sin ceros a la izquierda (antes los días 1–9 daban 0)
        const z = (x) => String(x).replace(/\b0(\d)/g, "$1").replace(/\s+/g, "");
        if (z(parts) === z(Number(dm[1]) + "/" + Number(dm[2]) + "," + Number(tm[1]) + ":" + tm[2])) cands.push(t);
      });
    });
    cands.sort((a, b) => Math.abs(a - now.getTime()) - Math.abs(b - now.getTime()));
    return cands[0] || 0;
  }
  // Página del directo: /fantasy/guiafantasy/directo/<slug>?j=N — crónica minuto a minuto (la de Comuniate), de la hora del partido hasta 2 días después
  // Iconos del jugador en el campo de FotMob: roja/amarilla, goles y asistencias (datos reales de FotMob: goal, assist, yellowCard, redCard, yellowRedCard).
  function lvPlEvents(ph, evs) {
    const cds = evs || [];
    if (cds.indexOf("redCard") >= 0 || cds.indexOf("yellowRedCard") >= 0) ph.appendChild(el("span", "pl-red"));
    else if (cds.indexOf("yellowCard") >= 0) ph.appendChild(el("span", "pl-yel"));
    const gl = cds.filter((x) => x === "goal").length;
    if (gl) { const ev = el("span", "pl-evs", "⚽"); if (gl > 1) ev.appendChild(el("i", null, String(gl))); ph.appendChild(ev); }
    const as = cds.filter((x) => x === "assist").length;
    if (as) { const ev = el("span", "pl-ast", "👟"); if (as > 1) ev.appendChild(el("i", null, String(as))); ev.title = as > 1 ? as + " asistencias" : "Asistencia"; ph.appendChild(ev); }
  }
  async function renderLivePage(slug) {
    const main = document.querySelector(".quiniela-main");
    if (!main) return;
    main.classList.add("mpage-open");
    document.querySelectorAll(".cx-sub").forEach((e) => e.classList.remove("hidden"));
    document.querySelectorAll("#tabsNav .tab, .gd .on, .mk-seg .on").forEach((e) => { e.classList.remove("active", "on"); e.removeAttribute("aria-current"); });
    document.querySelectorAll(".tab-panel").forEach((e) => e.classList.add("hidden"));
    const ch = $("cxChrome"); if (ch) ch.classList.add("hidden");
    const boxR = el("section", "panel mpage livepage");
    boxR.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i></div>';
    main.appendChild(boxR);
    let qj = ""; try { qj = new URLSearchParams(location.search).get("j") || ""; } catch (e) {}
    const matchUrl = "/fantasy/guiafantasy/partido/" + slug + (qj ? "?j=" + encodeURIComponent(qj) : "");
    let timer = null, lvTab = ""; try { lvTab = new URLSearchParams(location.search).get("t") || ""; } catch (e) {}
    const kindOf = (t) => {
      if (/¡\s*gol\b|golazo/i.test(t) && !/anulad|malogr|ocasi[oó]n|fuera de juego/i.test(t)) return ["goal", "⚽"];
      if (/tarjeta roja|expuls|doble amarilla|segunda amarilla/i.test(t) && !/amarilla a|le muestra tarjeta amarilla/i.test(t)) return ["red", "🟥"];
      if (/tarjeta amarilla|amonest/i.test(t)) return ["yellow", "🟨"];
      if (/cambio|sustitu|entra en su lugar/i.test(t)) return ["sub", "🔄"];
      if (/penalti/i.test(t)) return ["pen", "🎯"];
      if (/var\b/i.test(t)) return ["var", "📺"];
      if (/comenzado|comienza|descanso|final del partido|termina|segunda parte|primera parte/i.test(t)) return ["mark", "⏱️"];
      return ["", ""];
    };
    const lvSwipe = () => {
      if (boxR.__sw) return; boxR.__sw = 1;
      let x0 = 0, y0 = 0, t0 = 0, ok = false;
      const hScroll = (n) => { while (n && n !== boxR) { if (n.nodeType === 1 && n.scrollWidth > n.clientWidth + 4) { const o = getComputedStyle(n).overflowX; if (o === "auto" || o === "scroll") return true; } n = n.parentNode; } return false; };
      boxR.addEventListener("touchstart", (e) => { if (e.touches.length !== 1) { ok = false; return; } const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); ok = !hScroll(e.target); }, { passive: true });
      boxR.addEventListener("touchend", (e) => {
        if (!ok) return; ok = false;
        const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
        if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.6 || Date.now() - t0 > 700) return;
        const tabs = [].slice.call(boxR.querySelectorAll(".lv-tab:not(.lv-tab-xi)"));
        const i = tabs.findIndex((b) => b.classList.contains("on")), n = i + (dx < 0 ? 1 : -1);
        if (i < 0 || n < 0 || n >= tabs.length) return;
        tabs[n].click();
        const vis = [].slice.call(boxR.children).filter((c) => !c.classList.contains("hidden") && !c.classList.contains("lv-tabs") && !c.classList.contains("lv-head") && !c.classList.contains("lv-srctop") && !c.classList.contains("bk") && !c.classList.contains("mpage-back"));
        vis.forEach((c) => { c.classList.remove("lv-sl", "lv-sr"); void c.offsetWidth; c.classList.add(dx < 0 ? "lv-sl" : "lv-sr"); });
        try { tabs[n].scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); } catch (e2) {}
      }, { passive: true });
    };
    const paint = async (first, box = boxR) => {
      let jr = null;
      try { jr = await (await fetch(API + "/jornada" + (qj ? "?jornada=" + encodeURIComponent(qj) : ""))).json(); } catch (e) {}
      const m = ((jr && jr.matches) || []).find((x) => matchSlug(x.home, x.away) === slug);
      if (!m) { if (first) box.innerHTML = '<p class="muted small">No se encontró este partido.</p>'; return false; }
      const ko = kickoffMs(m), now = Date.now();
      const jn = Number(jr && jr.matchday) || Number(qj) || 0;
      const live = m.live || {};
      box.innerHTML = "";
      box.appendChild(backBtn(matchUrl, "mpage-back", "Partido"));
      const head = el("div", "lv-head"); head.appendChild(refreshBtn());
      const side = (name, crest) => { const t = el("div", "lv-team"); const im = el("img"); im.src = crest || ""; im.alt = ""; t.appendChild(im); t.appendChild(el("span", null, name)); return clubLink(t, name); };
      head.appendChild(side(m.home, m.homeCrest));
      const mid = el("div", "lv-mid");
      if (live.state === "live") {
        const lb = el("div", "lv-livebox");
        const pill = el("span", "lv-livepill"); pill.appendChild(el("i")); pill.appendChild(document.createTextNode("En directo")); lb.appendChild(pill);
        const lbl = String(live.minute || "");
        const mn = lbl.match(/(\d+(?:\+\d+)?)\s*$/);
        const per = lbl.split("·")[0].replace(/min\.?.*$/i, "").trim();
        if (mn) { const ln2 = el("div", "lv-liveline"); ln2.appendChild(el("b", null, mn[1] + "'")); if (per && per !== lbl) ln2.appendChild(el("span", null, per)); lb.appendChild(ln2); }
        else if (lbl) lb.appendChild(el("div", "lv-liveline", lbl));
        mid.appendChild(lb);
      } else mid.appendChild(el("div", "lv-state", live.state === "final" ? "Finalizado" : ((m.day || "") + " " + (m.date || "") + " · " + (m.time || "")).trim()));
      mid.appendChild(el("div", "lv-score", live.score && live.state !== "suspended" ? live.score : "vs"));
      head.appendChild(mid);
      head.appendChild(side(m.away, m.awayCrest));
      box.appendChild(head);
      let entries = null, fm = null, ok = false;
      let dstr = "";
      try { const pp = {}; new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(ko || now)).forEach((x) => { pp[x.type] = x.value; }); dstr = pp.year + pp.month + pp.day; } catch (e) {}
      try { const r = await (await fetch(API + "/directo?home=" + encodeURIComponent(m.home) + "&away=" + encodeURIComponent(m.away) + "&jornada=" + encodeURIComponent(jn) + (dstr ? "&date=" + dstr : ""))).json(); entries = (r && r.entries) || []; fm = r && r.fm; ok = true; } catch (e) {}
      // Cuenta atrás del descanso (hora real del final de la 1ª parte según FotMob + 15 min reglamentarios)
      try {
        const hf = fm && fm.halfs;
        const toMs = (v) => { const q = String(v || "").match(/^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2}):(\d{2})$/); if (!q) return 0; const u = Date.UTC(+q[3], +q[2] - 1, +q[1], +q[4], +q[5], +q[6]); const off = Date.parse(new Date(u).toLocaleString("en-US", { timeZone: "Europe/Madrid" })) - Date.parse(new Date(u).toLocaleString("en-US", { timeZone: "UTC" })); return u - off; };
        const t1 = hf && hf.firstHalfEnded && !hf.secondHalfStarted && !fm.finished ? toMs(hf.firstHalfEnded) : 0;
        if (t1 && Date.now() - t1 < 40 * 60 * 1000) {
          const ht = el("div", "lv-ht"); const big = el("b", null, ""); const sm = el("span", null, ""); ht.appendChild(big); ht.appendChild(sm); mid.appendChild(ht);
          let seen = false, tries = 0;
          const tick = () => {
            if (ht.isConnected) seen = true; else if (seen || ++tries > 40) { clearInterval(iv); return; }
            const left = t1 + 15 * 60 * 1000 - Date.now();
            if (left > 0) { const t = Math.ceil(left / 1000); big.textContent = String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"); sm.textContent = "hasta la segunda parte"; }
            else { big.textContent = ""; sm.textContent = "La segunda parte va a empezar"; }
          };
          const iv = setInterval(tick, 1000); tick();
        }
      } catch (e) {}
      // Marcador y minuto de la cabecera con los datos de FotMob (van más rápido que los de la jornada)
      let fmDone = false;
      try {
        if (fm && fm.started && Array.isArray(fm.score) && fm.score[0] != null && fm.score[1] != null && live.state !== "suspended") {
          // Futmondo va con retraso: su marcador solo sustituye al de la cabecera si tiene los mismos goles o más.
          const se = mid.querySelector(".lv-score");
          if (se) { const q0 = String(se.textContent || "").match(/^\s*(\d+)\s*-\s*(\d+)\s*$/); if (!q0 || fm.score[0] + fm.score[1] >= Number(q0[1]) + Number(q0[2])) se.textContent = fm.score[0] + " - " + fm.score[1]; }
          const hf = fm.halfs || {};
          const tM = (v) => { const q = String(v || "").match(/^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2}):(\d{2})$/); if (!q) return 0; const u = Date.UTC(+q[3], +q[2] - 1, +q[1], +q[4], +q[5], +q[6]); const off = Date.parse(new Date(u).toLocaleString("en-US", { timeZone: "Europe/Madrid" })) - Date.parse(new Date(u).toLocaleString("en-US", { timeZone: "UTC" })); return u - off; };
          if (fm.finished) {
            fmDone = true;
            const lbx = mid.querySelector(".lv-livebox");
            if (lbx) { const st = el("div", "lv-state", "Finalizado"); lbx.replaceWith(st); }
            else { const stx = mid.querySelector(".lv-state"); if (stx) stx.textContent = "Finalizado"; }
          } else {
            let lbx = mid.querySelector(".lv-livebox");
            if (!lbx) { const stx = mid.querySelector(".lv-state"); if (stx) { lbx = el("div", "lv-livebox"); const pl = el("span", "lv-livepill"); pl.appendChild(el("i")); pl.appendChild(document.createTextNode("En directo")); lbx.appendChild(pl); stx.replaceWith(lbx); } }
            if (lbx) {
              const fh = tM(hf.firstHalfStarted), fe = tM(hf.firstHalfEnded), sh = tM(hf.secondHalfStarted), se2 = tM(hf.secondHalfEnded);
              const mk = (n, base) => (n > base ? base + "+" + (n - base) : String(n)) + "'";
              let ml = "", per = "";
              if (sh && !se2) { ml = mk(45 + Math.floor((Date.now() - sh) / 60000) + 1, 90); per = "2ª parte"; }
              else if (fh && !fe) { ml = mk(Math.floor((Date.now() - fh) / 60000) + 1, 45); per = "1ª parte"; }
              else if (fe && !sh) { ml = ""; per = "Descanso"; }
              else if (fm.descanso) { ml = ""; per = "Descanso"; }
              // Futmondo da la parte («1ª parte»), no el minuto (va parado): solo se pinta si la cabecera no trae ya el de Comuniate.
              else if (fm.per && !lbx.querySelector(".lv-liveline")) { ml = ""; per = fm.per; }
              if (per) {
                const old = lbx.querySelector(".lv-liveline"); if (old) old.remove();
                const ln3 = el("div", "lv-liveline"); if (ml) ln3.appendChild(el("b", null, ml)); ln3.appendChild(el("span", null, per)); lbx.appendChild(ln3);
              }
            }
          }
        }
      } catch (e) {}
      const mm = (e) => e.t + "'" + (e.x ? "+" + e.x : "");
      const evs = (fm && fm.events) || [], sts = (fm && fm.stats) || [];
      let fechaCard = null; const secs = []; const sec = (title) => { const c = el("section", "lv-sec"); c.appendChild(el("h3", "lv-h", title)); box.appendChild(c); secs.push([title.split(" ")[0], c]); return [c]; };
      const srcTag = () => {};
      const ln = fm && fm.lineup;
      let ourHrefG = null;
      // 1) Campo en directo. Antes del partido FotMob manda la alineación vacía: en vez de un campo sin jugadores, se dice cuándo saldrá.
      const lnOk = !!(ln && ln.h && ln.a && [ln.h, ln.a].some((t) => (t.st || []).some((q) => q && q.x != null && q.y != null)));
      if (ln && ln.h && ln.a && !lnOk) {
        const [c0] = sec("Alineación");
        c0.appendChild(el("p", "muted small lv-note", "Aquí solo se muestran datos cuando el partido está en directo."));
      }
      if (lnOk) {
        if (!all || !all.length) { try { await load(); } catch (e) {} }
        const fnorm = (x) => stripAccents(String(x || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
        // Jugador de FotMob -> su ficha en nuestra web (mismo equipo; nombre completo o, si es único, el apellido)
        ourHrefG = (full, team) => {
          const tk = teamCanon(team);
          const pool = (all || []).filter((p) => p.id && teamCanon(p.team) === tk);
          const ft = fnorm(full).split(" ").filter(Boolean);
          if (!ft.length) return "";
          let best = null, bs = 0, tie = false;
          pool.forEach((p) => {
            const pt = fnorm(p.name).split(" ").filter((w) => w.length > 1);
            if (pt.length && pt.every((w) => ft.indexOf(w) >= 0)) { if (pt.length > bs) { bs = pt.length; best = p; tie = false; } else if (pt.length === bs && best && best.id !== p.id) tie = true; }
          });
          if (best && !tie) return "/jugador/" + encodeURIComponent(best.id) + "/" + nameSlug(best.name);
          const last = ft[ft.length - 1];
          const same = pool.filter((p) => { const pt = fnorm(p.name).split(" "); return pt[pt.length - 1] === last; });
          return same.length === 1 ? "/jugador/" + encodeURIComponent(same[0].id) + "/" + nameSlug(same[0].name) : "";
        };
        const [c] = sec("Alineación");
        const top = el("div", "lv-ptop");
        const rcls = (r) => (r >= 7 ? " rt-hi" : r ? " rt-lo" : "");
        [[ln.h, "h", m.homeCrest], [ln.a, "a", m.awayCrest]].forEach(([t, w, cr]) => {
          const d = el("div", "lv-pt " + w);
          const im = el("img"); im.alt = ""; im.src = cr || ""; d.appendChild(im);
          const tx = el("div", "lv-pt-tx"); tx.appendChild(el("b", null, t.name));
          const chips = el("div", "lv-chips");
          if (t.f) chips.appendChild(el("span", "lv-chip", t.f));
          if (t.r) chips.appendChild(el("span", "lv-chip lv-rate" + rcls(t.r), String(t.r.toFixed ? t.r.toFixed(1) : t.r).replace(".", ",")));
          tx.appendChild(chips); d.appendChild(tx); clubLink(d, t.name); top.appendChild(d);
        });
        c.appendChild(top);
        const pitch = el("div", "lv-pitch");
        pitch.appendChild(el("div", "lv-mid-line"));
        pitch.appendChild(el("div", "lv-circle"));
        [[ln.h, "h", m.homeCrest], [ln.a, "a", m.awayCrest]].forEach(([t, w, cr]) => {
          const tg = el("div", "lv-ptag " + w); const im = el("img"); im.alt = ""; im.src = cr || ""; tg.appendChild(im); tg.appendChild(el("span", null, t.name)); clubLink(tg, t.name); pitch.appendChild(tg);
        });
        const place = (t, home) => (t.st || []).forEach((q) => {
          if (q.x == null || q.y == null) return;
          const hrf = q.fid ? "/jugador/" + encodeURIComponent(q.fid) + "/" + nameSlug(q.n) : ourHrefG(q.n, t.name);
          const pl = el(hrf ? "a" : "div", "pl lv-abs"); if (hrf) pl.href = hrf;
          pl.style.setProperty("left", ((home ? q.x : 1 - q.x) * 100) + "%");
          pl.style.setProperty("top", ((home ? 6 + q.y * 40 : 94 - q.y * 40)) + "%");
          const ph = el("div", "pl-ph");
          const im = el("img"); im.loading = "lazy"; im.alt = ""; im.src = q.fid ? (q.img || "/img/avatar.svg") : "https://images.fotmob.com/image_resources/playerimages/" + q.id + ".png";
          im.addEventListener("error", () => { im.src = "/img/avatar.svg"; });
          ph.appendChild(im);
          if (q.r) ph.appendChild(el("span", "pl-pts" + (fm.potm && fm.potm.id === q.id ? " mvp" : rcls(q.r)), String(q.r.toFixed ? q.r.toFixed(1) : q.r).replace(".", ",") + (fm.potm && fm.potm.id === q.id ? " ★" : "")));
          lvPlEvents(ph, q.ev);
          pl.appendChild(ph);
          pl.appendChild(el("div", "pl-nm", String(q.n || "").split(" ").slice(-1)[0]));
          if (q.so) { const sw = el("div", "pl-sw out"); sw.appendChild(el("i", null, "▼")); sw.appendChild(document.createTextNode(q.so + "'")); pl.appendChild(sw); }
          pitch.appendChild(pl);
        });
        place(ln.h, true); place(ln.a, false);
        c.appendChild(pitch);
        [[ln.h, ln.h.name, m.homeCrest, "h"], [ln.a, ln.a.name, m.awayCrest, "a"]].forEach(([t, nm, cr, w]) => {
          if (!(t.sb || []).length) return;
          const bn = el("div", "al-bench lv-benchbox " + w);
          const bh = el("div", "lv-bench-h"); if (cr) { const ci = el("img"); ci.alt = ""; ci.src = cr; bh.appendChild(ci); } const bt = el("div", "lv-bench-t"); bt.appendChild(el("small", null, "Banquillo")); bt.appendChild(el("b", null, nm)); bh.appendChild(bt); bn.appendChild(bh);
          const row = el("div", "al-bench-row");
          t.sb.forEach((q) => {
            const hrf2 = q.fid ? "/jugador/" + encodeURIComponent(q.fid) + "/" + nameSlug(q.n) : ourHrefG(q.n, t.name);
            const pl = el(hrf2 ? "a" : "div", "pl" + (q.si ? "" : " lv-unused")); if (hrf2) pl.href = hrf2;
            const ph = el("div", "pl-ph");
            const im = el("img"); im.loading = "lazy"; im.alt = ""; im.src = q.fid ? (q.img || "/img/avatar.svg") : "https://images.fotmob.com/image_resources/playerimages/" + q.id + ".png";
            im.addEventListener("error", () => { im.src = "/img/avatar.svg"; });
            ph.appendChild(im);
            if (q.r) ph.appendChild(el("span", "pl-pts" + rcls(q.r), String(q.r.toFixed ? q.r.toFixed(1) : q.r).replace(".", ",")));
            lvPlEvents(ph, q.ev);
            pl.appendChild(ph);
            pl.appendChild(el("div", "pl-nm", String(q.n || "").split(" ").slice(-1)[0]));
            if (q.si) { const sw = el("div", "pl-sw in"); sw.appendChild(el("i", null, "▲")); sw.appendChild(document.createTextNode(q.si + "'")); pl.appendChild(sw); }
            row.appendChild(pl);
          });
          bn.appendChild(row); c.appendChild(bn);
        });
        srcTag(c, "Alineaciones y notas: Futmondo");
      }
      // 2) Hechos: top estadísticas, jugador del partido, eventos (del minuto más reciente al más antiguo) y momentos destacados
      const potm = fm && fm.potm, hlv = fm && fm.hl;
      const stBy = {}; sts.forEach((x) => { stBy[x.l] = x; });
      let news = [];
      try { if (fm) { const nj = await (await fetch(API + "/noticias")).json(); news = (nj && nj.noticias) || []; } } catch (e) {}
      if (evs.length || potm || hlv || sts.length) {
        const [c] = sec("Hechos");
        const varEs = (t) => String(t || "").split("·").map((p) => { const q = p.trim().toLowerCase(); const M = { "goal ruled out": "Gol anulado", "goal awarded": "Gol concedido", "goal confirmed": "Gol confirmado", "goal stands": "Gol válido", "offside": "Fuera de juego", "foul": "Falta", "handball": "Mano", "penalty awarded": "Penalti concedido", "penalty cancelled": "Penalti anulado", "penalty not awarded": "Penalti no concedido", "penalty overturned": "Penalti anulado", "no penalty": "Sin penalti", "red card": "Tarjeta roja", "red card given": "Tarjeta roja", "red card cancelled": "Roja anulada", "red card overturned": "Roja anulada", "no red card": "Sin roja", "card upgrade": "Tarjeta cambiada", "card upgraded": "Tarjeta cambiada", "yellow card": "Tarjeta amarilla", "mistaken identity": "Error de identidad", "no goal": "Gol anulado", "goal disallowed": "Gol anulado", "goal cancelled": "Gol anulado", "no foul": "Sin falta", "no offside": "Sin fuera de juego", "foul by attacker": "Falta del atacante", "offside in build-up": "Fuera de juego previo", "offside in buildup": "Fuera de juego previo", "ball out of play": "Balón fuera", "var check": "Revisión del VAR", "penalty": "Penalti" }; return M[q] || p.trim(); }).join(" · ");
        const cardsMap = {}; const card = (t, cls) => { const k = el("div", "lv-card" + (cls ? " " + cls : "")); if (t.charAt(0) !== "_") k.appendChild(el("h4", "lv-card-h", t)); cardsMap[t] = k; return k; };
        const pos = stBy["Posesión"];
        if (pos || stBy["Goles esperados (xG)"] || stBy["Tiros totales"] || stBy["Toques en el área rival"]) {
          const k = card("Top estadísticas");
          if (pos) {
            k.appendChild(el("div", "lv-pos-l", "Posesión"));
            const bar = el("div", "lv-pos"); const l = el("b", "h", String(pos.h) + "%"), r = el("b", "a", String(pos.a) + "%");
            l.style.setProperty("width", Math.max(14, Number(pos.h) || 50) + "%"); r.style.setProperty("width", Math.max(14, Number(pos.a) || 50) + "%");
            bar.appendChild(l); bar.appendChild(r); k.appendChild(bar);
          }
          ["Goles esperados (xG)", "Tiros totales", "Toques en el área rival"].forEach((nm) => {
            const x = stBy[nm]; if (!x) return;
            const hv = parseFloat(x.h), av = parseFloat(x.a);
            const row = el("div", "lv-tsr");
            row.appendChild(el("span", "lv-tsv" + (hv > av ? " win h" : ""), String(x.h).replace(".", ",")));
            row.appendChild(el("span", "lv-tsl", nm));
            row.appendChild(el("span", "lv-tsv" + (av > hv ? " win a" : ""), String(x.a).replace(".", ",")));
            k.appendChild(row);
          });
        }
        if (potm) {
          const k = card("Jugador del partido");
          const phref = (ourHrefG && ourHrefG(potm.n, potm.team)) || "";
          const row = el(phref ? "a" : "div", "lv-potm"); if (phref) row.href = phref;
          const im = el("img"); im.alt = ""; im.src = "https://images.fotmob.com/image_resources/playerimages/" + potm.id + ".png"; im.addEventListener("error", () => { im.src = "/img/avatar.svg"; });
          row.appendChild(im);
          const tx = el("div", "lv-potm-tx"); tx.appendChild(el("b", null, potm.n)); tx.appendChild(el("span", null, potm.team)); row.appendChild(tx);
          if (potm.r) row.appendChild(el("span", "lv-potm-r", String(potm.r).replace(".", ",") + " ★"));
          k.appendChild(row);
        }
        if (evs.length) {
        const kEv = card("Eventos");
        const list = el("div", "lv-evs");
        (() => { const ts = evs.filter((e) => e.k !== "half" && typeof e.t === "number"); const asc = !ts.length || ts[0].t <= ts[ts.length - 1].t; return asc ? evs.slice().reverse() : evs.slice(); })().forEach((e) => {
          if (e.k === "half") { list.appendChild(el("div", "lv-half", e.txt === "HT" ? "Descanso" : e.txt === "FT" ? "Final del partido" : e.txt || "")); return; }
          const row = el("div", "lv-evr" + (e.k === "goal" ? " goal" : ""));
          const l = el("div", "lv-evl"), r = el("div", "lv-evr2");
          const mn = el("span", "lv-evm", mm(e));
          const body = el("div", "lv-evb");
          if (e.k === "goal") {
            body.appendChild(el("strong", null, "⚽ " + e.name + (e.own ? " (en propia)" : e.pen ? " (penalti)" : "")));
            if (e.sc) body.appendChild(el("small", null, "Marcador " + e.sc + (e.assist ? " · Asistencia: " + String(e.assist).replace(/^\s*assist(?:ed)? by\s*/i, "") : "")));
          } else if (e.k === "card") {
            const sq = el("i", "lv-sq" + (/red/i.test(e.card) ? " red" : "")); body.appendChild(sq);
            body.appendChild(el("strong", null, e.name));
            body.appendChild(el("small", null, /red/i.test(e.card) ? "Tarjeta roja" : "Tarjeta amarilla"));
          } else if (e.k === "sub") {
            body.appendChild(el("span", "lv-in", "↑ " + e.inn));
            body.appendChild(el("span", "lv-out", "↓ " + e.out));
          } else if (e.k === "var") {
            body.classList.add("lv-var");
            const vb = el("span", "lv-varb", "VAR"); body.appendChild(vb);
            const vt = el("div", "lv-var-t");
            vt.appendChild(el("strong", null, e.txt ? varEs(e.txt) : "Revisión del VAR"));
            if (e.name) vt.appendChild(el("small", null, e.name));
            body.appendChild(vt);
          }
          (e.h ? l : r).appendChild(body);
          row.appendChild(l); row.appendChild(mn); row.appendChild(r);
          list.appendChild(row);
        });
        kEv.appendChild(list);
        }
        const inf = fm && fm.info;
        const FM_CREST = (id) => "https://images.fotmob.com/image_resources/logo/teamlogo/" + id + ".png";
        const fdate = (iso) => { try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "long", day: "numeric", month: "long" }).format(new Date(iso)); } catch (e) { return ""; } };
        const fhour = (iso) => { try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)); } catch (e) { return ""; } };
        const fshort = (iso) => { try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "numeric", month: "short" }).format(new Date(iso)).replace(/\./g, ""); } catch (e) { return ""; } };
        const fdm = (iso) => { try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "short" }).format(new Date(iso)).replace(/\./g, ""); } catch (e) { return ""; } };
        const PAIS = { Spain: "España", Portugal: "Portugal", France: "Francia", Italy: "Italia", Germany: "Alemania", England: "Inglaterra" };
        const COMP = { "UEFA Champions League": "Champions League", "UEFA Europa League": "Europa League", "UEFA Conference League": "Conference League", "UEFA Europa Conference League": "Conference League", "Copa del Rey": "Copa del Rey", "Supercopa": "Supercopa" };
        // Fecha (arriba del todo)
        if (inf && inf.date) {
          const k = card("_fecha", "lv-when");
          const l = el("div", "lv-when-l");
          const chips = el("div", "lv-when-chips");
          if (inf.league) chips.appendChild(el("span", "lv-wchip", inf.league));
          if (inf.round) chips.appendChild(el("span", "lv-wchip alt", "Jornada " + inf.round));
          l.appendChild(chips);
          const dd = fdate(inf.date); l.appendChild(el("div", "lv-when-d", dd.charAt(0).toUpperCase() + dd.slice(1)));
          k.appendChild(l);
          k.appendChild(el("div", "lv-when-t", fhour(inf.date)));
        }
        // Forma: últimos resultados con su fecha
        const fm2 = fm && fm.form;
        if (fm2 && (fm2[0] || []).length + (fm2[1] || []).length) {
          const k = card("Últimos partidos");
          const two = el("div", "lv-form");
          [[ln && ln.h ? ln.h.name : m.home, fm2[0], m.homeCrest], [ln && ln.a ? ln.a.name : m.away, fm2[1], m.awayCrest]].forEach(([nm, arr, cr]) => {
            const col = el("div", "lv-fcol");
            const hd = el("div", "lv-fhead"); if (cr) { const ci = el("img"); ci.alt = ""; ci.src = cr; hd.appendChild(ci); } hd.appendChild(el("span", null, nm)); clubLink(hd, nm); col.appendChild(hd);
            (arr || []).slice().reverse().forEach((x) => {
              const r = el("div", "lv-frow");
              r.appendChild(el("span", "lv-fd", x.d ? fdm(x.d) : ""));
              r.appendChild(el("span", "lv-fp " + (x.r === "W" ? "w" : x.r === "L" ? "l" : "d"), x.sc));
              const im = el("img"); im.alt = ""; im.loading = "lazy"; im.src = x.logo; clubLink(im, x.ourHome ? x.an : x.hn); r.appendChild(im);
              col.appendChild(r);
            });
            two.appendChild(col);
          });
          k.appendChild(two);
        }
        // Estadio
        const SVG = (p) => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
        const ICO = {
          stadium: SVG('<ellipse cx="12" cy="8" rx="8" ry="3.5"/><path d="M4 8v8c0 1.9 3.6 3.5 8 3.5s8-1.6 8-3.5V8"/><path d="M8 11.5v6M12 12v7M16 11.5v6"/>'),
          users: SVG('<circle cx="9" cy="8" r="3"/><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 5.5a3 3 0 0 1 0 5.5M18 14c2 .7 3 2.4 3 5"/>'),
          pitch: SVG('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.5"/>'),
          temp: SVG('<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>'),
          sun: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>'),
          cloud: SVG('<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9.5 4.3 4.3 0 0 1 17 18z"/>'),
          rain: SVG('<path d="M7 14a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 5.5 4.3 4.3 0 0 1 17 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>'),
          snow: SVG('<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>'),
          storm: SVG('<path d="M7 14a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 5.5 4.3 4.3 0 0 1 17 14z"/><path d="M12 13l-2 4h3l-2 4"/>'),
          fog: SVG('<path d="M4 9h16M6 13h14M4 17h12"/>'),
          foul: SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5M12 16v.5"/>')
        };
        const icoEl = (n, cls) => { const e = el("span", cls || "lv-svg"); e.innerHTML = ICO[n] || ""; return e; };
        if (inf && inf.stadium) {
          const k = card("Estadio");
          const st = inf.stadium;
          const row = (ic, main, sub, extra) => { const r = el("div", "lv-std-r"); const ie = el("span", "lv-std-ic"); ie.appendChild(icoEl(ic)); r.appendChild(ie); const t = el("div", "lv-std-tx"); t.appendChild(main); if (sub) t.appendChild(sub); r.appendChild(t); if (extra) r.appendChild(extra); k.appendChild(r); return t; };
          let mapBtn = null;
          if (st.lat != null && st.lng != null) { mapBtn = el("a", "lv-std-map"); mapBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>'; mapBtn.href = "https://www.google.com/maps?q=" + st.lat + "," + st.lng; mapBtn.target = "_blank"; mapBtn.rel = "noopener noreferrer"; mapBtn.title = "Ver en el mapa"; }
          row("stadium", el("b", null, st.n), el("span", "lv-std-s", [st.city, PAIS[st.country] || st.country].filter(Boolean).join(", ")), mapBtn);
          if (st.cap) {
            const t = row("users", el("div", "lv-kv2", ""), null);
            const l1 = t.firstChild; l1.appendChild(el("span", null, "Capacidad")); l1.appendChild(el("b", null, Number(st.cap).toLocaleString("es-ES")));
            if (inf.att) {
              const l2 = el("div", "lv-kv2"); l2.appendChild(el("span", null, "Asistencia")); l2.appendChild(el("b", null, Number(inf.att).toLocaleString("es-ES"))); t.appendChild(l2);
              const pc = Math.max(1, Math.min(100, Math.round(inf.att / st.cap * 100)));
              const bar = el("div", "lv-att"); const f = el("i"); f.style.setProperty("width", pc + "%"); bar.appendChild(f); bar.appendChild(el("em", null, pc + " %")); t.appendChild(bar);
            }
          }
          if (st.surface) { const t = row("pitch", el("div", "lv-kv2", ""), null); t.firstChild.appendChild(el("span", null, "Superficie")); t.firstChild.appendChild(el("b", null, /grass/i.test(st.surface) ? "Césped" : /artificial|turf/i.test(st.surface) ? "Césped artificial" : st.surface)); }
          if (inf.wx) {
            const d0 = String(inf.wx.d || "").toLowerCase();
            const wi = /thunder|storm/.test(d0) ? "storm" : /snow/.test(d0) ? "snow" : /rain|shower|drizzle/.test(d0) ? "rain" : /fog|mist|haze/.test(d0) ? "fog" : /partly|mostly cloudy|cloud|overcast/.test(d0) ? "cloud" : /clear|sunny/.test(d0) ? "sun" : "";
            const t = row("temp", el("div", "lv-kv2", ""), null); t.firstChild.appendChild(el("span", null, "El tiempo")); { const wb = el("b", "lv-wx", Math.round(inf.wx.t) + " °C"); if (wi) wb.appendChild(icoEl(wi, "lv-svg sm")); t.firstChild.appendChild(wb); }
          }
        }
        // Árbitro
        if (inf && inf.ref) {
          const k = card("Árbitro");
          const top = el("div", "lv-ref-top");
          if (inf.ref.img) { const fi = el("img"); fi.alt = ""; fi.src = inf.ref.img; top.appendChild(fi); }
          const rt = el("div", "lv-ref-id"); rt.appendChild(el("b", null, inf.ref.n)); rt.appendChild(el("span", null, PAIS[inf.ref.country] || inf.ref.country)); top.appendChild(rt);
          k.appendChild(top);
          const rs = inf.ref.stats || {};
          const lab = (x) => (Math.abs(x.fill - x.afill) <= 5 ? ["En la media", ""] : x.fill > x.afill ? ["Por encima de la media", "hi"] : ["Por debajo de la media", "lo"]);
          const grid = el("div", "lv-ref-grid");
          [["yellowCards", "Tarjetas amarillas", "card"], ["fouls", "Faltas", "foul"]].forEach(([key, nm, ic]) => {
            const x = rs[key]; if (!x) return;
            const cell = el("div", "lv-ref-c");
            const h = el("div", "lv-ref-h"); h.appendChild(ic === "card" ? el("span", "lv-ycard") : icoEl(ic, "lv-svg sm")); h.appendChild(el("b", null, nm)); cell.appendChild(h);
            const v = el("div", "lv-ref-v"); v.appendChild(el("strong", null, String(x.v).replace(".", ","))); v.appendChild(el("small", null, " / Partido")); cell.appendChild(v);
            const tr = el("div", "lv-ref-bar");
            const f = el("i"); f.style.setProperty("width", Math.max(2, Math.min(100, x.fill)) + "%"); tr.appendChild(f);
            const dot = el("u"); dot.style.setProperty("left", Math.max(2, Math.min(98, x.fill)) + "%"); tr.appendChild(dot);
            const tk = el("s"); const al = Math.max(2, Math.min(98, x.afill)); tk.style.setProperty("left", al + "%");
            if (x.avg != null) { const tl = el("em", null, "Media " + String(x.avg).replace(".", ",")); tl.style.setProperty("left", Math.max(18, Math.min(82, al)) + "%"); tr.appendChild(tl); }
            tr.appendChild(tk);
            cell.appendChild(tr);
            const lb = lab(x); cell.appendChild(el("span", "lv-ref-l " + lb[1], lb[0]));
            grid.appendChild(cell);
          });
          k.appendChild(grid);
          if (inf.league) k.appendChild(el("div", "lv-ref-foot", inf.league));
        }
        // Noticias relacionadas con el partido
        if (news.length) {
          const nrmN = (x) => stripAccents(String(x || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
          // Los nombres de cada club salen de la tabla única (/fantasy/teams.js).
          const keysOf = (nm) => (window.EduTeams ? window.EduTeams.alias(nm) : [nrmN(nm).split(" ")[0]]);
          const hk = keysOf(m.home), ak = keysOf(m.away);
          const hit = (t, ks) => ks.some((q) => q && new RegExp("\\b" + q).test(t));
          const sc = news.map((x, i) => { const t = nrmN(x.title); const a = hit(t, hk), b = hit(t, ak); return { x, i, s: (a ? 1 : 0) + (b ? 1 : 0) }; }).filter((r) => r.s > 0).sort((p, q) => q.s - p.s || p.i - q.i).slice(0, 5);
          if (sc.length) {
            const k = card("Noticias del partido");
            sc.forEach((r) => {
              // La noticia se abre en TU web (nunca en la fuente externa)
              const a = el("a", "lv-nw"); a.href = newsHref(r.x.link);
              a.addEventListener("click", (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) return; ev.preventDefault(); openNoticiaInline(r.x.link, r.x.title); });
              if (r.x.thumb) { const im = el("img"); im.alt = ""; im.loading = "lazy"; im.src = r.x.thumb; im.addEventListener("error", () => im.remove()); a.appendChild(im); }
              const t = el("div", "lv-nw-t"); t.appendChild(el("b", null, r.x.title)); t.appendChild(el("small", null, (r.x.date || "") + (r.x.time ? " · " + r.x.time : ""))); a.appendChild(t);
              k.appendChild(a);
            });
          }
        }
        // Partido siguiente (con su competición)
        // Sin repetidos (FotMob da el siguiente de cada equipo y puede ser el mismo partido) y sin el partido que ya se está viendo
        const nkey = (x) => String((x.hid || x.hn || "") + "-" + (x.aid || x.an || "") + "-" + (x.d || ""));
        const seenN = new Set();
        const nrm = (t) => stripAccents(String(t || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
        const sameT = (a, b) => { const x = nrm(a), y = nrm(b); return x.some((w) => y.indexOf(w) >= 0); };
        const nx = ((fm && fm.next) || []).filter((x) => {
          if (!x || !x.d) return false;
          const k = nkey(x); if (seenN.has(k)) return false; seenN.add(k);
          try { if (m && sameT(x.hn, m.home) && sameT(x.an, m.away)) return false; } catch (e) {}
          return true;
        });
        if (nx.length) {
          const k = card("Partido siguiente");
          nx.forEach((x) => {
            const r = el("div", "lv-next");
            const side = (id, nm) => { const d = el("div", "lv-ns"); const im = el("img"); im.alt = ""; im.src = FM_CREST(id); d.appendChild(im); d.appendChild(el("span", null, nm)); clubLink(d, nm); return d; };
            const tp = el("div", "lv-next-lg"); tp.appendChild(el("span", "lv-lgchip", COMP[x.lg] || x.lg || "")); tp.appendChild(el("span", null, fshort(x.d))); r.appendChild(tp);
            const row = el("div", "lv-next-row");
            row.appendChild(side(x.hid, x.hn));
            const mid = el("div", "lv-nm2"); mid.appendChild(el("b", null, fhour(x.d))); row.appendChild(mid);
            row.appendChild(side(x.aid, x.an));
            r.appendChild(row);
            k.appendChild(r);
          });
        }
        // Momentos destacados (abajo del todo) con miniatura de YouTube
        if (hlv) {
          const k = card("Momentos destacados");
          const a2 = el("a", "lv-hl"); a2.href = hlv.url; a2.target = "_blank"; a2.rel = "noopener noreferrer";
          const yid = (String(hlv.url).match(/[?&]v=([\w-]{6,})/) || String(hlv.url).match(/youtu\.be\/([\w-]{6,})/) || [])[1];
          const thumb = yid ? "https://i.ytimg.com/vi/" + yid + "/hqdefault.jpg" : (hlv.image || hlv.img || "");
          if (thumb) { const im = el("img"); im.alt = "Resumen del partido"; im.loading = "lazy"; im.src = thumb; im.addEventListener("error", () => { const alt = hlv.image || hlv.img; if (alt && im.src !== alt) im.src = alt; }); a2.appendChild(im); }
          a2.appendChild(el("span", "lv-hl-shade"));
          const pb = el("span", "lv-play"); pb.appendChild(el("i")); a2.appendChild(pb);
          const cap = el("span", "lv-hl-cap"); cap.appendChild(el("b", null, "Resumen del partido")); cap.appendChild(el("small", null, "Ver en YouTube")); a2.appendChild(cap);
          k.appendChild(a2);
        }
        fechaCard = cardsMap["_fecha"] || null; ["Jugador del partido", "Eventos", "Top estadísticas", "Últimos partidos", "Estadio", "Árbitro", "Noticias del partido", "Partido siguiente", "Momentos destacados"].forEach((n) => { if (cardsMap[n]) c.appendChild(cardsMap[n]); });
      }
      // 3) Estadísticas
      if (sts.length) {
        const [c] = sec("Estadísticas");
        const list = el("div", "lv-stats");
        let lastG = "";
        sts.forEach((x) => {
          if (x.g && x.g !== lastG) { list.appendChild(el("div", "lv-stat-g", x.g)); lastG = x.g; }
          const hv = parseFloat(x.h), av = parseFloat(x.a), tot = (hv || 0) + (av || 0);
          const row = el("div", "lv-stat");
          const tp = el("div", "lv-stat-top");
          tp.appendChild(el("b", null, String(x.h).replace(".", ",") + (x.u || "")));
          tp.appendChild(el("span", null, x.l));
          tp.appendChild(el("b", null, String(x.a).replace(".", ",") + (x.u || "")));
          row.appendChild(tp);
          const b2 = el("div", "lv-stat-bar"), l2 = el("i"), r2 = el("i");
          const pl2 = tot > 0 ? Math.round(hv / tot * 100) : 50;
          l2.style.setProperty("width", pl2 + "%"); r2.style.setProperty("width", (100 - pl2) + "%");
          b2.appendChild(l2); b2.appendChild(r2); row.appendChild(b2);
          list.appendChild(row);
        });
        c.appendChild(list);
        srcTag(c, "Estadísticas: FotMob");
      }
      if (!secs.length) box.appendChild(el("p", "muted small lv-note", ok ? "Todavía no hay datos del partido." : "No se pudo cargar el directo."));
      // 5) Clasificación
      if (fm && fm.table && fm.table.length) {
        const [c] = sec("Clasificación · LaLiga");
        const tb = el("div", "lv-table");
        const hd = el("div", "lv-trow lv-thead");
        ["#", "Equipo", "J", "G", "E", "P", "+/-", "DG", "PTS"].forEach((h, i) => hd.appendChild(el("span", i === 1 ? "lv-tn" : "", h)));
        tb.appendChild(hd);
        fm.table.forEach((x) => {
          const hl = x.id === fm.hid || x.id === fm.aid;
          const r = el("div", "lv-trow" + (hl ? " me" : ""));
          const pos = el("span", "lv-tp", String(x.i)); if (x.q) pos.style.setProperty("box-shadow", "inset 3px 0 0 " + x.q);
          r.appendChild(pos);
          const tn = el("span", "lv-tn"); const ci = el("img"); ci.alt = ""; ci.loading = "lazy"; ci.src = "https://images.fotmob.com/image_resources/logo/teamlogo/" + x.id + ".png"; tn.appendChild(ci); tn.appendChild(el("em", null, x.n)); clubLink(tn, x.n); r.appendChild(tn);
          [x.p, x.w, x.d, x.l, x.gf, x.dg, x.pt].forEach((v, i) => r.appendChild(el("span", i === 6 ? "lv-pts" : "", String(v))));
          tb.appendChild(r);
        });
        c.appendChild(tb);
        srcTag(c, "Clasificación: FotMob");
      }
      const h2 = null; // «Cara a cara» quitado (FotMob bloqueado, 05/12/2026)
      if (h2 && h2.m && h2.m.length) {
        const [c] = sec("Cara a Cara");
        const k = el("div", "lv-card");
        const sum = el("div", "lv-h2sum");
        const hid = fm.hid, aid = fm.aid;
        const crest = (id) => { const im = el("img"); im.alt = ""; im.src = "https://images.fotmob.com/image_resources/logo/teamlogo/" + id + ".png"; return im; };
        sum.appendChild(crest(hid));
        [["h", h2.sum[0], "Victorias"], ["d", h2.sum[1], "Empates"], ["a", h2.sum[2], "Victorias"]].forEach(([cl, n, lb]) => { const d = el("div", "lv-h2c"); d.appendChild(el("span", "lv-h2n " + cl, String(n))); d.appendChild(el("b", null, lb)); sum.appendChild(d); });
        sum.appendChild(crest(aid));
        k.appendChild(sum);
        h2.m.forEach((x) => {
          const r = el("div", "lv-h2r");
          const top = el("div", "lv-h2top"); top.appendChild(el("span", null, (() => { try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric" }).format(new Date(x.d)); } catch (e) { return ""; } })())); top.appendChild(el("span", null, x.lg)); r.appendChild(top);
          const mt = el("div", "lv-h2m");
          const l = el("span", "lv-h2t l"); l.appendChild(el("em", null, x.hn)); l.appendChild(crest(x.hid));
          const rg = el("span", "lv-h2t r"); rg.appendChild(crest(x.aid)); rg.appendChild(el("em", null, x.an));
          mt.appendChild(l); mt.appendChild(el("b", "lv-h2s", x.sc ? x.sc.replace(/\s/g, " ") : (() => { try { return new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" }).format(new Date(x.d)); } catch (e) { return ""; } })())); mt.appendChild(rg);
          r.appendChild(mt); k.appendChild(r);
        });
        c.appendChild(k);
      }
      if (secs.length) {
        const ORD = (live.state === "live" ? ["Hechos", "Alineación", "Estadísticas"] : ["Alineación", "Hechos", "Estadísticas"]).concat(["Cara", "Clasificación"]);
        secs.sort((x, y) => ORD.indexOf(x[0]) - ORD.indexOf(y[0]));
        secs.forEach(([k, c]) => box.appendChild(c));
        const srcTop = el("p", "lv-srctop", "Fuente de los datos: Futmondo");
        box.insertBefore(srcTop, secs[0][1]);
        let cur = lvTab; if (!secs.some((x) => x[0] === cur)) cur = secs[0][0];
        const bar = el("div", "lv-tabs");
        secs.forEach(([k, c]) => {
          const b = el("button", "lv-tab" + (k === cur ? " on" : ""), k === "Cara" ? "Cara a cara" : k); b.type = "button";
          b.addEventListener("click", () => { const t0 = bar.getBoundingClientRect().top; lvTab = k; bar.querySelectorAll(".lv-tab").forEach((x) => x.classList.toggle("on", x === b)); secs.forEach(([k2, c2]) => c2.classList.toggle("hidden", k2 !== k)); const dt = bar.getBoundingClientRect().top - t0; if (Math.abs(dt) > 1) window.scrollBy(0, dt); });
          bar.appendChild(b);
          c.classList.toggle("hidden", k !== cur);
        });
        box.insertBefore(bar, secs[0][1]);
        if (fechaCard) { fechaCard.classList.add("in"); head.appendChild(fechaCard); }
      }
      lvSwipe();
      return live.state !== "final" && !fmDone;
    };
    try {
      const more = await paint(true);
      if (more) timer = setInterval(async () => {
        if (!document.body.contains(boxR)) { clearInterval(timer); return; }
        if (document.hidden) return;
        const y = window.scrollY;
        try {
          // Se prepara la página nueva aparte y se cambia de golpe: sin parpadeos ni saltos
          const tmp = el("div"); const mo = await paint(false, tmp);
          if (tmp.childNodes.length) {
            const tb = boxR.querySelector(".lv-tabs"), sl = tb ? tb.scrollLeft : 0;
            boxR.replaceChildren(...tmp.childNodes);
            const tb2 = boxR.querySelector(".lv-tabs"); if (tb2) tb2.scrollLeft = sl;
          }
          if (!mo) clearInterval(timer);
        } catch (e) {}
        window.scrollTo(0, y);
      }, 10000);
    } catch (e) { boxR.innerHTML = '<p class="muted small">No se pudo cargar el directo.</p>'; }
  }
  async function renderMatchPage(slug) {
    const main = document.querySelector(".quiniela-main");
    if (!main) return;
    main.classList.add("mpage-open");
    // La barra Inicio / Noticias / Mercado se queda arriba también aquí (en toda la web).
    document.querySelectorAll(".cx-sub").forEach((e) => e.classList.remove("hidden"));
    document.querySelectorAll("#tabsNav .tab, .gd .on, .mk-seg .on").forEach((e) => { e.classList.remove("active", "on"); e.removeAttribute("aria-current"); });
    document.querySelectorAll(".tab-panel").forEach((e) => e.classList.add("hidden"));
    const ch = $("cxChrome"); if (ch) ch.classList.add("hidden");
    const box = el("section", "panel mpage");
    box.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i><i class="s"></i></div>';
    main.appendChild(box);
    let timer = null;
    let waitPts = false;
    const run = async (first) => {
      let qj = ""; try { qj = new URLSearchParams(location.search).get("j") || ""; } catch (e) {}
      // Pide un JSON con reintentos: la API a veces falla o devuelve la jornada vacía un instante
      // (límite de football-data) y antes eso se veía como "No se encontró el partido".
      const getJ = async (u, okFn) => {
        for (let t = 0; t < 3; t++) {
          try { const r = await (await fetch(u)).json(); if (!okFn || okFn(r)) return r; } catch (e) {}
          await new Promise((res) => setTimeout(res, 500 * (t + 1)));
        }
        return null;
      };
      const hasMs = (r) => !!(r && r.matches && r.matches.length);
      let jr = await getJ(API + "/jornada" + (qj ? "?jornada=" + encodeURIComponent(qj) : ""), hasMs);
      let ms = (jr && jr.matches) || [];
      const enAd = (r) => ((r && r.adelantados) || []).some((x) => matchSlug(x.home, x.away) === slug);
      if (!ms.some((x) => matchSlug(x.home, x.away) === slug) && !qj && !enAd(jr)) {
        // Sin ?j=: busca en las jornadas cercanas, de varias en varias a la vez (antes una a una = lentísimo)
        const cur = Number(jr && jr.matchday) || 0;
        const tryBatch = async (list) => {
          const rs = await Promise.all(list.filter((n) => n >= 1 && n <= 38).map((n) => getJ(API + "/jornada?jornada=" + n, hasMs)));
          for (const j2 of rs) { if (j2 && (j2.matches || []).some((x) => matchSlug(x.home, x.away) === slug)) { jr = j2; ms = j2.matches; return true; } }
          return false;
        };
        if (cur) { (await tryBatch([cur - 1, cur + 1, cur - 2, cur + 2])) || (await tryBatch([cur + 3, cur - 3, cur - 4, cur - 5, cur - 6, cur - 7])); }
      }
      let jn = Number(jr && jr.matchday) || 0;
      let m = ms.find((x) => matchSlug(x.home, x.away) === slug);
      // Partido adelantado de otra jornada (J23 el 2/12/2026): va con su jornada real
      if (!m) { const ad = ((jr && jr.adelantados) || []).find((x) => matchSlug(x.home, x.away) === slug); if (ad) { m = ad; jn = Number(ad.adelantado) || jn; } }
      if (!m) { if (first) box.innerHTML = '<p class="muted small">No se pudo cargar el partido. <a href="" onclick="location.reload();return false">Reintentar</a></p>'; return false; }
      // Partido en juego: lo útil son los datos en directo, no la alineación; se abre directamente esa página
      if (first && m.live && m.live.state === "live" && !/[?&]xi=1/.test(location.search)) { location.replace("/fantasy/guiafantasy/directo/" + slug + (jn ? "?j=" + encodeURIComponent(jn) : "")); return false; }
      // Cabecera al instante con lo que ya se sabe; lo demás se rellena al llegar
      if (first) { try { renderMatchDetail(box, m, { __quick: true }, jn, null, "", false, null); box.appendChild(Object.assign(document.createElement("div"), { className: "mpage-skel", innerHTML: '<i></i><i class="s"></i>' })); } catch (e) {} }
      // Todo lo del partido a la vez (antes iba una petición detrás de otra)
      const enc = encodeURIComponent;
      // Aplazado (Rayo–Athletic, J8 jugado en la J16): Comuniate lo guarda en su jornada ORIGINAL, no en la que lo juega.
      const jDet = Number(m.aplazado) > 0 ? Number(m.aplazado) : jn;
      const pD = getJ(API + "/detallepartido?home=" + enc(m.home) + "&away=" + enc(m.away) + "&jornada=" + enc(jDet), (r) => !!r && !r.error);
      const pC = fetch(API + "/alineaciones-confirmadas?jornada=" + enc(jn), { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      const pO = fetch(API + "/once?home=" + enc(m.home) + "&away=" + enc(m.away) + "&jornada=" + enc(jn), { cache: "no-store" }).then((r) => r.json()).catch(() => null);
      const pL = (!all || !all.length) ? load().catch(() => {}) : Promise.resolve();
      // Puntos de Futmondo ya guardados por el servidor (se guardan solos al acabar el partido): así llegan con el resto, sin rayas ni esperas
      const pP = fetch(API + "/puntos-jornada?jornada=" + enc(jn)).then((r) => r.json()).catch(() => null);
      let [d, cPre, oPre, pPre] = await Promise.all([pD, pC, pO, pP, pL]);
      // Un aplazado aún sin jugar sale en su jornada original como «FINALIZADO 0-0» con todos a 0: es relleno, no un dato.
      // Hasta 100 min después del saque se descarta (nunca se enseña un resultado inventado).
      if (d && Number(m.aplazado) > 0) { const ko0 = kickoffMs(m); if (ko0 && Date.now() < ko0 + 100 * 60000) d = { home: d.home, away: d.away, state: "", score: null, scoreAway: null, stadium: d.stadium, referee: d.referee, goalsHome: [], goalsAway: [], homePlayers: [], awayPlayers: [], url: d.url }; }
      if (pPre && pPre.pts && typeof pPre.pts === "object") mpPtsPre = pPre.pts;
      if (!d) { if (first) box.innerHTML = '<p class="muted small">No se pudo cargar el partido. <a href="" onclick="location.reload();return false">Reintentar</a></p>'; return false; }
      const finalNow = (m.live && m.live.state === "final") || /finaliz/i.test(String(d.state || ""));
      // En juego: se enseña lo que hay ahora en el campo (tabla de jugadores) en vez de la probable
      // Nunca "en juego" antes de la hora del partido (aunque la fuente traiga jugadores)
      const koMs = kickoffMs(m);
      mpLive = !!(!finalNow && (!koMs || Date.now() >= koMs) && d.homePlayers && d.homePlayers.length >= 11 && d.awayPlayers && d.awayPlayers.length >= 11);
      const finished = finalNow || mpLive;
      // Alineación para el campo (solo si el partido NO ha acabado): primero
      // la confirmada (Comuniate, literal); si aún no está, la probable
      // (FutbolFantasy con % y banquillo). Si ya acabó, en su lugar se
      // muestran los jugadores que jugaron de verdad (tabla PUNTOS). La
      // probable se pide también con el partido acabado, solo por las fotos
      // recortadas de FF (el mercado no siempre tiene foto de todos).
      let xi = null, xiKind = "", ffData = null;
      mpConf = null;
      {
        try {
          const c = cPre;
          const cm = findXiMatch((c && c.matches) || [], m.home, m.away);
          if (cm) { mpConf = cm; if (!finished) { xi = cm; xiKind = "confirmada"; } }
        } catch (e) {}
      }
      {
        try {
          const o = oPre;
          if (o && o.home && (((o.home.starters || []).length) || ((o.away.starters || []).length) || ((o.home.bench || []).length) || ((o.away.bench || []).length))) {
            ffData = o;
            if (!(((o.home.starters || []).length) || ((o.away.starters || []).length))) ffData.benchOnly = true;
            if (!finished && !xi && !o.benchOnly) { xi = o; xiKind = "probable"; }
          }
        } catch (e) {}
      }
      mpTeams = { home: m.home, away: m.away };
      mpCambios = []; mpPairs = []; mpReds = []; mpGm = null;
      if (finished) { try { const cj = await (await fetch(API + "/cambios?home=" + encodeURIComponent(m.home) + "&away=" + encodeURIComponent(m.away) + "&jornada=" + encodeURIComponent(jn))).json(); mpCambios = cj.subs || []; mpReds = cj.reds || []; mpGm = cj.gm || null; } catch (e) {} }
      // Nunca "probable" con % si el partido ya empezó o si todos están al 100% (= confirmada)
      const sure = (o) => o && o.starters && o.starters.length >= 10 && o.starters.every((p) => p.prob === 100);
      if (xiKind === "probable" && xi && ((m.live && m.live.state === "live") || (sure(xi.home) && sure(xi.away) && !(kickoffMs(m) && kickoffMs(m) - Date.now() > 3 * 3600 * 1000)))) xiKind = "confirmada";
      if (xiKind === "confirmada" && !finished) {
        const fb = await fmBenchFor(m, jn);
        if (fb) { ffData = ffData || { home: {}, away: {} }; ffData.home = ffData.home || {}; ffData.away = ffData.away || {}; if (fb.home.length) ffData.home.bench = fb.home; if (fb.away.length) ffData.away.bench = fb.away; }
      }
      renderMatchDetail(box, m, d, jn, xi, xiKind, finished, ffData);
      // Un equipo juega ANTES otro partido (adelantado/aplazado): su once probable aún no es el de este partido
      if (!finished && !(xiKind === "confirmada") && oPre) {
        const notas = ["home", "away"].map((k) => oPre[k] && oPre[k].antes ? antesTxt(oPre[k].name || m[k], oPre[k].antes) : "").filter(Boolean);
        if (notas.length) {
          // El campo vacío de ese equipo no se pinta (salía «0-0-0»): basta con el aviso
          ["home", "away"].forEach((k) => {
            if (!(oPre[k] && oPre[k].antes)) return;
            const nm = String(oPre[k].name || m[k]);
            box.querySelectorAll(".al").forEach((c) => { const f = c.querySelector(".al-foot"); if (f && f.textContent.indexOf(nm + " ·") === 0 && !c.querySelector("a[href*='/jugador/']")) c.remove(); });
          });
          const nt = el("p", "muted small mpage-live-note", notas.join(" "));
          const an = box.querySelector(".mpage-xi-h");
          if (an) an.insertAdjacentElement("afterend", nt); else box.insertBefore(nt, box.children[1] || null);
        }
      }
      box.appendChild(buildOtherMatches(ms, m, jn));
      // Los puntos de MI liga Futmondo se piden aparte (por jugador y con
      // caché en el backend) y se pintan encima en cuanto llegan.
      // Partido acabado pero sin puntos todavía: se sigue buscando cada minuto hasta que lleguen
      let pointsIn = true;
      if (finished) { try { const r = await fillMpPoints(box, d, jn); if (!mpLive) pointsIn = r !== false; } catch (e) { pointsIn = false; } }
      if (finalNow && !pointsIn) { const h = box.querySelector(".mpage-xi-h"); if (h) h.insertAdjacentElement("afterend", el("p", "muted small mpage-live-note", "Pendiente de puntos")); }
      waitPts = finalNow && !pointsIn;
      return !finalNow || !pointsIn;
    };
    // Si llegan datos nuevos distintos de lo que se pintó al instante (carga rápida), se repinta en el sitio
    let swrT = null, tick = 0;
    const onSwr = (ev) => {
      if (!document.body.contains(box)) { document.removeEventListener("cx:swr", onSwr); return; }
      const u = (ev.detail && ev.detail.url) || "";
      if (!/detallepartido|\/once|alineaciones-confirmadas|cambios|puntos|\/jornada/.test(u)) return;
      clearTimeout(swrT);
      swrT = setTimeout(async () => {
        if (!document.body.contains(box)) return;
        const y = window.scrollY; box.style.minHeight = box.offsetHeight + "px";
        try { await run(false); } catch (e) {}
        box.style.minHeight = ""; window.scrollTo(0, y);
      }, 250);
    };
    document.addEventListener("cx:swr", onSwr);
    try {
      const more = await run(true);
      // Actualización en directo cada minuto, en el sitio (sin recargar ni mover lo que estás viendo)
      if (more) timer = setInterval(async () => {
        if (!document.body.contains(box)) { clearInterval(timer); return; }
        if (document.hidden) return;
        // Esperando los puntos de Futmondo: se mira cada 15 s; en directo, cada minuto
        if (!waitPts && (++tick % 4)) return;
        const y = window.scrollY;
        box.style.minHeight = box.offsetHeight + "px";
        try { const mo = await run(false); if (!mo) clearInterval(timer); } catch (e) {}
        box.style.minHeight = "";
        window.scrollTo(0, y);
      }, 15000);
    } catch (e) { try { console.error('partido:', e && e.stack || e); } catch (e2) {} box.innerHTML = '<p class="muted small">No se pudo cargar el partido.</p>'; }
  }
  // Ficha de jugador como página propia:
  // /jugador/<id>/<nombre>
  async function renderPlayerPage(id) {
    const main = document.querySelector(".quiniela-main");
    if (!main) return;
    // La barra Inicio / Noticias / Mercado se queda arriba también aquí (en toda la web).
    document.querySelectorAll(".cx-sub").forEach((e) => e.classList.remove("hidden"));
    document.querySelectorAll("#tabsNav .tab, .gd .on, .mk-seg .on").forEach((e) => { e.classList.remove("active", "on"); e.removeAttribute("aria-current"); });
    document.querySelectorAll(".tab-panel").forEach((e) => e.classList.add("hidden"));
    const ch = $("cxChrome"); if (ch) ch.classList.add("hidden");
    const box = el("section", "panel playerpage");
    box.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i></div>';
    main.appendChild(box);
    const draw = (d, first) => {
      const p = (all || []).find((x) => String(x.id) === String(id)) || {};
      const y = window.scrollY;
      box.innerHTML = "";
      box.appendChild(backBtn("/fantasy/guiafantasy/mercado", "", "Mercado"));
      box.appendChild(renderFicha(d, p));
      if (!first) window.scrollTo(0, y);
    };
    let lastD = null, previewOn = false;
    // Vista previa al momento: nombre, foto, club, valor, puntos y media salen del mercado ya guardado en el móvil.
    // Los puntos por partido NO se ponen aquí (necesitan saber si Futmondo ya los publicó): llegan con la ficha completa.
    const preview = () => {
      if (lastD || !document.body.contains(box)) return;
      const p = (all || []).find((x) => String(x.id) === String(id));
      if (!p || !p.name) return;
      previewOn = true;
      draw({ id: p.id, name: p.name, role: p.role, role2: p.role2, value: p.value, change: p.change, status: p.status, points: p.points, average: p.avg, matches5: p.matches, team: p.team, logo: p.logo, photo: p.photo }, true);
    };
    const paint = async (first) => {
      // La ficha se pinta en cuanto llega /jugador; el mercado completo (más pesado) se carga aparte y repinta después.
      const needAll = !all || !all.length;
      const pl = needAll ? load().catch(() => {}) : Promise.resolve();
      if (first) { if (needAll) pl.then(preview); else preview(); }
      const full = fetch(API + "/jugador?id=" + encodeURIComponent(id)).then((r) => r.json());
      // Primero la ficha rápida (sin futbolfantasy/transfermarkt); en cuanto llega la completa se repinta.
      let d = null;
      if (first) {
        try { d = await fetch(API + "/jugador?id=" + encodeURIComponent(id) + "&fast=1").then((r) => r.json()); } catch (e) {}
        if (d && d.name) { lastD = d; draw(d, !previewOn); }
        full.then((fd) => { if (fd && fd.name && document.body.contains(box)) { lastD = fd; draw(fd, false); } }).catch(() => {});
        if (!(d && d.name)) { d = await full; lastD = d; draw(d, !previewOn); }
      } else { d = await full; lastD = d; draw(d, false); }
      if (needAll) pl.then(() => { if (document.body.contains(box) && lastD) draw(lastD, false); });
      if (first && !playedJ) ensurePlayedJ().then(() => { if (playedJ && document.body.contains(box) && lastD) draw(lastD, false); }).catch(() => {});
    };
    try { await paint(true); } catch (e) {
      try { await new Promise((r) => setTimeout(r, 1200)); await paint(true); } catch (e2) {
        box.innerHTML = '<p class="muted small">No se pudo cargar la ficha.</p>';
        const rb = el("button", "btn", "Reintentar"); rb.style.margin = "10px"; rb.onclick = () => location.reload(); box.appendChild(rb);
      }
    }
    let swrP = null;
    const onSwrP = (ev) => {
      if (!document.body.contains(box)) { document.removeEventListener("cx:swr", onSwrP); return; }
      const u = (ev.detail && ev.detail.url) || "";
      if (u.indexOf("/jugador?id=" + id) < 0 && !/\/mercado/.test(u)) return;
      clearTimeout(swrP); swrP = setTimeout(() => { paint(false).catch(() => {}); }, 250);
    };
    document.addEventListener("cx:swr", onSwrP);
  }

  function openMatchFicha(m, jn) {
    const w = el("div");
    w.appendChild(el("div", "cx-sk"));
    showModal(w);
    try { history.pushState({ tab: currentTab, ficha: 1 }, "", location.href); } catch (e) {}
    (async () => {
      let r = null;
      for (let a = 0; a < 2 && !r; a++) {
        try {
          const j = await (await fetch(API + "/once?home=" + encodeURIComponent(m.home) + "&away=" + encodeURIComponent(m.away) + "&jornada=" + encodeURIComponent(jn))).json();
          if (j && ((j.home && j.home.starters && j.home.starters.length) || (j.away && j.away.starters && j.away.starters.length))) r = j;
        } catch (e) {}
        if (!r && a === 0) await new Promise((x) => setTimeout(x, 1500));
      }
      if (!r) {
        const c = el("div");
        c.appendChild(el("p", "muted small", "No se pudieron cargar las alineaciones."));
        showModal(c);
        return;
      }
      const card = el("div", "alin-card");
      const head = el("div", "alin-mhead");
      head.appendChild(el("div", "alin-mtitle", "Jornada " + jn + " · LaLiga" + (r.stadium ? " · " + r.stadium : "")));
      if (m.tv && m.tv.length) {
        const tv = el("div", "alin-mtv");
        m.tv.forEach((c2) => { if (!c2 || !c2.logo) return; const im = el("img"); im.src = c2.logo; im.alt = c2.name || ""; im.title = c2.name || ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); tv.appendChild(im); });
        head.appendChild(tv);
      }
      const teams = el("div", "alin-mteams");
      const hb = el("div", "alin-mteam");
      if (m.homeCrest) { const im = el("img"); im.src = m.homeCrest; im.alt = ""; hb.appendChild(im); }
      hb.appendChild(el("span", null, m.home));
      teams.appendChild(hb);
      teams.appendChild(el("span", "alin-mvs", "vs"));
      const ab = el("div", "alin-mteam");
      if (m.awayCrest) { const im = el("img"); im.src = m.awayCrest; im.alt = ""; ab.appendChild(im); }
      ab.appendChild(el("span", null, m.away));
      teams.appendChild(ab);
      head.appendChild(teams);
      head.appendChild(el("div", "alin-mwhen", ((m.day || "") + " " + (m.date || "") + " " + (m.time || "")).trim()));
      head.appendChild(probLegendBtn());
      card.appendChild(head);
      const pitches = el("div", "alin-pitches");
      pitches.appendChild(renderPitch(r.home || {}, m.homeCrest));
      pitches.appendChild(renderPitch(r.away || {}, m.awayCrest));
      card.appendChild(pitches);
      showModal(card);
    })();
  }

  function filteredList() {
    const q = stripAccents($("mjSearch") ? $("mjSearch").value.trim() : "");
    const team = teamFilter;
    const role = $("mjRole") ? $("mjRole").value : "";
    let list = all.filter((p) => {
      if (q && !stripAccents(p.name).includes(q)) return false;
      if (team && p.team !== team && teamCanon(p.team) !== teamCanon(team)) return false;
      if (role && p.role !== role) return false;
      const v = Number(p.value) || 0;
      if (v < rangeMin || v > rangeMax) return false;
      // Filtro "probabilidad de jugar" (dato de FutbolFantasy que ya trae el mercado).
      if (probSel === "90" || probSel === "70") { if (!(Number(p.prob) >= Number(probSel))) return false; }
      else if (probSel === "low") { if (!(p.prob != null && Number(p.prob) < 50)) return false; }
      return true;
    });
    const mq = MQ[quick];
    if (mq) list = list.filter((p) => { const m = minsOf(p); return m && mq.test(m); });
    else if (quick === "chollos") list = list.filter((p) => (Number(p.change) || 0) < -150000 && (Number(p.points) || 0) > 25);
    else if (quick === "bajando") list = list.filter((p) => (Number(p.change) || 0) < 0);
    else if (quick === "subiendo") list = list.filter((p) => (Number(p.change) || 0) > 0);
    else if (quick === "racha") list = list.filter((p) => { const f = (p.fitness || []).slice(-3); return f.length === 3 && f.every((x) => Number(x) > 0); });
    else if (quick === "vuelven") list = list.filter((p) => { const f = p.fitness || []; return f.length >= 3 && Number(f[0]) <= 0 && Number(f[f.length - 1]) > 0; });
    else if (quick === "multipos") list = list.filter((p) => p.role2);
    if (mq) list = list.slice().sort((a, b) => mq.sort(minsOf(a), minsOf(b)));
    else if (q || quick) list = list.slice().sort((a, b) => b.value - a.value);
    else if (sortMode === "up") list = list.filter((p) => hlChange(p) > 0).sort((a, b) => hlChange(b) - hlChange(a));
    else if (sortMode === "down") list = list.filter((p) => hlChange(p) < 0).sort((a, b) => hlChange(a) - hlChange(b));
    else list = list.slice().sort((a, b) => b.value - a.value);
    return list;
  }

  function renderGrid() {
    const grid = $("marketGrid");
    if (!grid) return;
    restoreMercState();
    saveMercState();
    grid.innerHTML = "";
    // Venimos del botón "en racha" de un equipo: bajar hasta la lista ya filtrada.
    try {
      if (sessionStorage.getItem("merc_scroll") && grid.offsetParent !== null) {
        sessionStorage.removeItem("merc_scroll");
        setTimeout(() => { const g = $("marketGrid"); if (g) g.scrollIntoView({ block: "start" }); }, 450);
      }
    } catch (e) {}
    const _sq = $("mjSearch"), _rl = $("mjRole");
    if ((_sq && _sq.value.trim()) || quick || teamFilter || (_rl && _rl.value) || probSel || rangeMin > 0 || (rangeMax !== Infinity && rangeMax > 0 && document.querySelector("#mxPrice .mx-chip.active") && (Number(document.querySelector("#mxPrice .mx-chip.active").dataset.max) || 0)) || sortMode !== "all") {
      const rb = el("button", "btn-ghost mkt-reset", "✕ Quitar filtros y ver todos los jugadores"); rb.type = "button";
      rb.addEventListener("click", resetMercFilters);
      grid.appendChild(rb);
    }
    const top = el("div", "mkt-top");
    const tl = el("div", "mkt-tl");
    tl.appendChild(el("div", "mkt-headline", "📋 Todos los jugadores"));
    tl.appendChild(el("div", "mkt-hint", "↔ Desliza la tabla para ver más columnas"));
    top.appendChild(tl);
    const seg = el("div", "hl-seg");
    [["1", "Hoy"], ["7", "7 días"], ["14", "14 días"], ["30", "30 días"], ["all", "Temporada"]].forEach(([k, lab]) => {
      const b = el("button", "hl-btn" + (hlPeriod === k ? " active" : ""), lab);
      b.type = "button";
      b.addEventListener("click", () => { const y = window.scrollY; hlPeriod = k; renderGrid(); renderRachas(); window.scrollTo(0, y); });
      seg.appendChild(b);
    });
    top.appendChild(seg);
    grid.appendChild(top);
    const mqa = MQ[quick];
    if (mqa) {
      if (!minsMap && !minsLoading && !minsFail) loadMinutos();
      if (!minsMap) { grid.appendChild(el("p", "market-empty", minsFail ? "Sin datos de minutos ahora mismo." : "Cargando minutos…")); return; }
    }
    const list0 = filteredList();
    const pctOf = (p) => { const ch = hlChange(p); const prev = (Number(p.value) || 0) - ch; return prev > 0 ? (ch / prev) * 100 : 0; };
    const vantOf = (p) => (Number(p.value) || 0) - hlChange(p);
    const sorters = {
      jugador: (a, b) => String(a.name || "").localeCompare(String(b.name || "")),
      pct: (a, b) => pctOf(a) - pctOf(b),
      tend: (a, b) => (Number(a.tend) || 0) - (Number(b.tend) || 0),
      rival: (a, b) => (Number(a.prob) || 0) - (Number(b.prob) || 0),
      valor: (a, b) => (Number(a.value) || 0) - (Number(b.value) || 0),
      vant: (a, b) => vantOf(a) - vantOf(b),
      dif: (a, b) => hlChange(a) - hlChange(b),
    };
    let list = list0;
    if (mktSort.key && sorters[mktSort.key]) list = list0.slice().sort((a, b) => mktSort.dir * sorters[mktSort.key](a, b));
    if (!list.length) { grid.appendChild(el("p", "market-empty", "Sin resultados.")); return; }
    const wrap = el("div", "mkt-wrap");
    const tbl = el("div", "mkt-table");
    const head = el("div", "mkt-row mkt-head");
    const cols = [["jugador", "Jugador", false], ["valor", "Valor", true], ["vant", "Valor ant.", true], ["dif", "Diferencia", true], ["pct", "% Dif", true], ["tend", "Tend.", true], ["rival", "Próx. rival", false]];
    cols.forEach(([key, label, sortable]) => {
      const h = el("span", "mkt-h" + (mktSort.key === key ? " active" : ""), label);
      if (sortable) {
        h.appendChild(el("span", "mkt-arrow", mktSort.key === key ? (mktSort.dir > 0 ? " ▲" : " ▼") : " ⇅"));
        h.style.cursor = "pointer";
        h.addEventListener("click", () => { if (mktSort.key === key) mktSort.dir = -mktSort.dir; else { mktSort.key = key; mktSort.dir = -1; } renderGrid(); });
      }
      head.appendChild(h);
    });
    tbl.appendChild(head);
    list.slice(0, shown).forEach((p) => {
      const row = el("button", "mkt-row"); row.type = "button";
      const ch = hlChange(p);
      const prev = (Number(p.value) || 0) - ch;
      const j = el("div", "mkt-jug");
      const ph = el("div", "mkt-photo");
      ph.appendChild(photoImg(p.photo, "mkt-img"));
      const rb = roleBadge(p.role);
      if (rb) ph.appendChild(el("span", "mkt-pos posb posb-" + posCls(p.role), rb + (roleBadge(p.role2) ? "·" + roleBadge(p.role2) : "")));
      j.appendChild(ph);
      const jj = el("div", "mkt-jname");
      jj.appendChild(el("b", null, p.name));
      const tm = el("span", "mkt-jteam");
      if (p.logo) { const lg = el("img"); lg.src = p.logo; lg.alt = ""; lg.loading = "lazy"; tm.appendChild(lg); }
      if (p.team) tm.appendChild(el("span", null, p.team));
      clubLink(tm, p.team);
      jj.appendChild(tm);
      if (mqa) { const mm = minsOf(p); if (mm) jj.appendChild(el("span", "mkt-mins", mqa.line(mm))); }
      j.appendChild(jj);
      row.appendChild(j);
      row.appendChild(el("div", "mkt-val", money(p.value) + " €"));
      const sinDato = !hlKnown(p);
      row.appendChild(el("div", "mkt-vant", sinDato ? "—" : money(prev) + " €"));
      const dif = el("div", "mkt-dif " + (ch > 0 ? "up" : ch < 0 ? "down" : "flat"));
      dif.appendChild(el("span", "mkt-lens", "💹"));
      dif.appendChild(el("span", null, sinDato ? "—" : (ch > 0 ? "+" : ch < 0 ? "−" : "") + formatDots(Math.abs(ch)) + " €"));
      row.appendChild(dif);
      const pctv = prev > 0 ? (ch / prev) * 100 : 0;
      row.appendChild(el("div", "mkt-pct " + (ch > 0 ? "up" : ch < 0 ? "down" : "flat"), sinDato ? "—" : (pctv >= 0 ? "+" : "−") + Math.abs(pctv).toFixed(2).replace(".", ",") + "%"));
      const t = Number(p.tend) || 0;
      row.appendChild(el("div", "mkt-tend " + (t > 0 ? "up" : t < 0 ? "down" : "flat"), t ? ((t > 0 ? "▲ " : "▼ ") + Math.abs(t) + "d") : "—"));
      const rv = el("div", "mkt-rival");
      if (p.jornadaFf) rv.appendChild(el("b", null, "J" + p.jornadaFf));
      if (p.casaFf != null) rv.appendChild(el("span", null, p.casaFf ? "🏠" : "✈️"));
      if (p.rivalFf) rv.appendChild(el("span", "mkt-rv", shortRival(p.rivalFf)));
      if (p.prob != null) { const mp = el("span", "mkt-prob", p.prob + "%"); mp.title = probTitle(p.prob); rv.appendChild(mp); }
      row.appendChild(rv);
      row.addEventListener("click", () => openFicha(p)); try { row.dataset.pid = p.id || ""; } catch (e) {}
      tbl.appendChild(row);
    });
    wrap.appendChild(tbl);
    grid.appendChild(wrap);
    if (list.length > shown) {
      const more = el("button", "btn-ghost market-more", "Ver más (" + (list.length - shown) + ")");
      more.addEventListener("click", () => { shown += 18; renderGrid(); });
      grid.appendChild(more);
    }
  }

  function renderEstado() {
    const box = $("estadoBox");
    if (!box) return;
    box.innerHTML = "";
    const sel = $("estadoSel") ? $("estadoSel").value : "";
    const allGroups = [
      { key: "injured", title: "Lesionados", test: (s) => String(s).indexOf("injured") === 0 },
      { key: "redcard", title: "Sancionados", test: (s) => s === "redcard" },
      { key: "doubt", title: "Dudas", test: (s) => s === "doubt" },
    ];
    const groups = sel ? allGroups.filter((g) => g.key === sel) : allGroups;
    let any = false;
    groups.forEach((g) => {
      const list = all.filter((p) => g.test(p.status)).sort((a, b) => b.value - a.value);
      if (!list.length) return;
      any = true;
      const sec = el("div", "estado-sec");
      sec.appendChild(el("h3", "estado-title", g.title + " (" + list.length + ")"));
      const grid = el("div", "market-grid");
      list.slice(0, 40).forEach((p) => grid.appendChild(playerCard(p, openFicha)));
      sec.appendChild(grid);
      box.appendChild(sec);
    });
    if (!any) box.appendChild(el("p", "market-empty", sel ? "Nadie en ese estado ahora mismo." : "Sin bajas ni dudas ahora mismo."));
  }

  // Nombre completo de otra fuente (p. ej. "Jan Oblak") -> jugador del mercado ("Oblak").
  // Solo si es seguro: todas las palabras del nombre del mercado están en el nombre y gana uno solo (el de más palabras). Si hay duda, no hay enlace.
  function playerByFullName(name) {
    if (!all || !all.length) return null;
    const fold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    const ut = fold(name);
    if (!ut.length) return null;
    let best = [], n = 0;
    all.forEach((p) => { const t = fold(p.name); if (!t.length || !p.id || !t.every((w) => ut.indexOf(w) >= 0)) return; if (t.length > n) { n = t.length; best = [p]; } else if (t.length === n) best.push(p); });
    return best.length === 1 ? best[0] : null;
  }
  /* ---------- Comparador de jugadores ----------
     Solo datos reales: lo básico sale del mercado de Futmondo (ya cargado) y el detalle de /jugador (Futmondo).
     "Prob. jugar" es el % de FutbolFantasy que ya usa el mercado. Lo que no hay se muestra como "—", nunca se calcula ni se inventa.
     Las comparaciones guardadas viven en este dispositivo (localStorage), sin gastar escrituras de KV. */
  const CMP_SEL_KEY = "gf:cmp:sel:v1", CMP_SAVED_KEY = "gf:cmp:saved:v1", CMP_DATA_KEY = "gf:cmp:data:v1";
  function cmpGet(k, fb) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? fb : v; } catch (e) { return fb; } }
  // La última búsqueda del comparador se recuerda solo 30 minutos; las comparaciones guardadas a mano no caducan.
  const CMP_SEL_MAX = 30 * 60e3;
  function cmpSet(k, v) { try { localStorage.setItem(k, JSON.stringify(k === CMP_SEL_KEY && v && typeof v === "object" ? { a: v.a || null, b: v.b || null, at: Date.now() } : v)); } catch (e) {} }
  function cmpFind(id) {
    if (!id || !all || !all.length) return null;
    return all.find((p) => String(p.id) === String(id)) || null;
  }
  function cmpSaved() { const l = cmpGet(CMP_SAVED_KEY, []); return Array.isArray(l) ? l.filter((x) => x && x.a && x.b && x.a.id && x.b.id) : []; }
  function cmpSavedIdx(a, b) {
    const A = String(a.id), B = String(b.id);
    return cmpSaved().findIndex((x) => (String(x.a.id) === A && String(x.b.id) === B) || (String(x.a.id) === B && String(x.b.id) === A));
  }

  // Detalle de /jugador reducido a lo que se compara; se guarda el último bueno por si Futmondo falla.
  function cmpYmd(iso) {
    try { const d = new Date(iso); if (isNaN(d)) return ""; return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(d).replace(/-/g, ""); } catch (e) { return ""; }
  }
  function cmpCompact(f) {
    const ms = Array.isArray(f.matches) ? f.matches : [];
    const pa = f.participacion || {};
    const has = ms.length > 0; // sin partidos de Futmondo no hay goles ni minutos: no se inventan ceros
    const vd = (days) => { const x = (f.valores || []).find((v) => v && v.days === days); return x && x.diff != null ? Number(x.diff) : null; };
    // Puntos: los 5 últimos partidos vienen de Futmondo (fitness, en orden de fecha); el resto, "lg" calculado con las reglas de la liga.
    const fit = Array.isArray(f.fitness) ? f.fitness : [];
    const msd = ms.slice().sort((x, y) => (Date.parse(y.date) || 0) - (Date.parse(x.date) || 0) || y.r - x.r);
    const valByR = {};
    // Partidos terminados cuyos puntos Futmondo aún no ha publicado (f.fitLag): se quedan sin valor, no se les pone el del anterior.
    const lagN = Number(f.fitLag) || 0;
    const waitR = {};
    msd.filter((m) => m.finished !== false).forEach((m, k) => { const i = k - lagN; if (i < 0) { waitR[m.r] = true; return; } if (i < fit.length && fit[fit.length - 1 - i] != null) valByR[m.r] = Math.round(fit[fit.length - 1 - i]); });
    const mlist = ms.map((m) => {
      const casa = m.home === f.team;
      const rv = casa ? m.away : (m.away === f.team ? m.home : (m.away || m.home || ""));
      let pt = valByR[m.r] != null ? valByR[m.r] : null, calc = false;
      if (pt == null && m.lg != null && !waitR[m.r]) { pt = Math.round(Number(m.lg)); calc = true; }
      const E = m.ev || {};
      if ((Number(m.mins) || 0) <= 0 && pt == null) { pt = 0; calc = false; } // no jugó: 0 puntos
      return { r: m.r, dt: cmpYmd(m.date), hm: m.home || "", aw: m.away || "", rv, h: casa ? 1 : 0, mn: Number(m.mins) || 0, sb: m.sub ? 1 : 0, g: Number(E.g) || 0, a: Number(E.a) || 0, y: Number(m.yellow) || 0, rd: Number(m.red) || 0, pt, calc: calc ? 1 : 0 };
    }).sort((x, y) => y.r - x.r);
    return {
      t: Date.now(),
      nm: f.name || "",
      ms: has ? mlist : null,
      age: Number(f.age) > 0 ? Number(f.age) : null,
      goals: has ? ms.reduce((s, m) => s + (Number(m.ev && m.ev.g) || 0), 0) : null,
      assists: has ? ms.reduce((s, m) => s + (Number(m.ev && m.ev.a) || 0), 0) : null,
      pctStart: has && pa.played > 0 ? pa.pctStart : null,
      pctMin: has ? pa.pctMin : null,
      avgMin: has && pa.played > 0 ? pa.avgMin : null,
      v5: vd(5), v30: vd(30),
      vT: f.temporada && f.temporada.diff != null ? Number(f.temporada.diff) : null,
    };
  }
  async function cmpFicha(id) {
    for (let k = 0; k < 2; k++) {
      try {
        const r = await Promise.race([fetch(API + "/jugador?id=" + encodeURIComponent(id)), new Promise((_, rej) => setTimeout(() => rej(new Error("tiempo")), 15000))]);
        const d = await r.json();
        if (d && !d.error && d.name) return d;
      } catch (e) {}
    }
    return null;
  }
  async function cmpLoadOne(id) {
    const d = await cmpFicha(id);
    // Se lee el almacén DESPUÉS de esperar: las dos fichas se piden a la vez y, si no, una pisaba a la otra.
    const store = cmpGet(CMP_DATA_KEY, {});
    if (d) {
      const c = cmpCompact(d);
      if (c.goals != null) {
        store[id] = c;
        const ks = Object.keys(store);
        if (ks.length > 60) ks.sort((x, y) => (store[x].t || 0) - (store[y].t || 0)).slice(0, ks.length - 60).forEach((x) => { delete store[x]; });
        cmpSet(CMP_DATA_KEY, store);
        return { c, stale: false };
      }
      if (store[id]) return { c: store[id], stale: true };
      return { c, stale: false, partial: true };
    }
    if (store[id]) return { c: store[id], stale: true };
    return null;
  }

  let cmpOpen = null;
  document.addEventListener("pointerdown", (e) => {
    if (cmpOpen && !cmpOpen.contains(e.target)) { cmpOpen.classList.remove("open"); cmpOpen = null; }
  });
  function cmpSlot(p, which) {
    const c = el("div", "cmpx-slot2" + (p ? "" : " empty") + " cmpx-s-" + which);
    const pw = el("div", "cmpx-photowrap cmpx-s2photo");
    if (p) {
      const ph = el("div", "cmp2-photo"); ph.appendChild(photoImg(p.photo)); pw.appendChild(ph);
      const cb = cmpCrest(p, "cmpx-crestbadge"); if (cb) pw.appendChild(clubLink(cb, p.team));
    } else {
      pw.appendChild(el("div", "cmpx-s2ph", which === "a" ? "1" : "2"));
    }
    c.appendChild(pw);
    const body = el("div", "cmpx-s2body");
    body.appendChild(el("div", "cmpx-s2k", "JUGADOR " + (which === "a" ? "1" : "2")));
    if (p) {
      body.appendChild(el("div", "cmpx-s2name", p.name));
      const sub = el("div", "cmpx-s2sub");
      const rb = roleBadge(p.role), rb2 = roleBadge(p.role2);
      if (rb) sub.appendChild(el("span", "pk-pos posb posb-" + posCls(p.role), rb + (rb2 ? " · " + rb2 : "")));
      sub.appendChild(clubLink(el("span", "cmpx-s2team", p.team || ""), p.team));
      if (p.value != null) sub.appendChild(el("span", "cmpx-s2val", money(p.value) + " €"));
      body.appendChild(sub);
    } else {
      body.appendChild(el("div", "cmpx-s2name", which === "a" ? "Elige el primer jugador" : "Elige el segundo jugador"));
    }
    // Desplegable que se puede escribir: campo + lista debajo con foto, escudo y posición de cada jugador (Edu 02/11).
    // Letra de 16 px y lista dentro de la página (no a pantalla completa) para que el iPhone no haga zoom.
    const box = el("div", "cmpx-s2box");
    const inp = el("input", "cmpx-s2in"); inp.type = "search"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "off"); inp.setAttribute("enterkeyhint", "search");
    inp.placeholder = p ? "Cambiar jugador" : "Elegir jugador";
    inp.setAttribute("aria-label", which === "a" ? "Jugador 1" : "Jugador 2");
    const arrow = el("button", "cmpx-s2arrow"); arrow.type = "button"; arrow.setAttribute("aria-label", "Ver lista"); arrow.textContent = "▾";
    box.appendChild(inp); box.appendChild(arrow);
    const pop = el("div", "cmpx-pop"); pop.hidden = true;
    const popList = el("div", "cmpx-pop-list"); pop.appendChild(popList);
    const st = {};
    const closePop = () => { pop.hidden = true; c.classList.remove("open"); document.removeEventListener("pointerdown", outside, true); };
    const outside = (e) => { if (!c.contains(e.target)) closePop(); };
    const pickPl = (pl) => { closePop(); inp.value = ""; inp.blur(); choose(pl); };
    const fillPop = () => pickFill(popList, inp.value, pickPl, st);
    const openPop = () => {
      // Ya abierto: no volver a pintar la lista (en el móvil rompía el foco y no dejaba escribir)
      if (!pop.hidden) return;
      document.querySelectorAll(".cmpx-pop").forEach((o) => { if (o !== pop) { o.hidden = true; const sl = o.closest(".cmpx-slot2"); if (sl) sl.classList.remove("open"); } });
      fillPop(); pop.hidden = false; c.classList.add("open");
      document.addEventListener("pointerdown", outside, true);
    };
    inp.addEventListener("focus", openPop);
    inp.addEventListener("input", () => { st.mode = null; fillPop(); popList.scrollTop = 0; if (pop.hidden) openPop(); });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { const f = popList.querySelector(".pk-row"); if (f) f.click(); } else if (e.key === "Escape") closePop(); });
    arrow.addEventListener("click", () => { if (pop.hidden) { openPop(); try { inp.focus(); } catch (e) {} } else closePop(); });
    c.appendChild(pop);
    body.appendChild(box);
    c.appendChild(body);
    const choose = (pl) => {
      const other = which === "a" ? cmpSel.b : cmpSel.a;
      if (other && String(other) === String(pl.id)) { cmpNote("Elige dos jugadores distintos."); return; }
      cmpSel[which] = String(pl.id);
      cmpSet(CMP_SEL_KEY, cmpSel);
      cmpNote("");
      cmpPaint();
      cmpLoadDetail(false);
    };
    return c;
  }
  // Selector a pantalla completa: buscador fijo arriba, lista debajo. Sigue al "viewport visual" del móvil (teclado abierto).
  function openCmpOverlay(title, choose) {
    const ov = el("div", "cmpov");
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-label", title);
    const bar = el("div", "cmpov-bar");
    const back = el("button", "cmpov-back", "←"); back.type = "button"; back.setAttribute("aria-label", "Cerrar");
    const inp = el("input", "cmpov-inp"); inp.type = "search"; inp.placeholder = "Buscar jugador…"; inp.autocomplete = "off"; inp.setAttribute("autocapitalize", "off"); inp.setAttribute("enterkeyhint", "search");
    bar.appendChild(back); bar.appendChild(inp);
    const list = el("div", "cmpov-list");
    ov.appendChild(bar); ov.appendChild(list);
    document.body.appendChild(ov);
    lockScroll(true);
    const vv = window.visualViewport;
    const fit = () => { if (!vv) return; ov.style.top = vv.offsetTop + "px"; ov.style.height = vv.height + "px"; };
    fit();
    if (vv) { vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit); }
    const st = {};
    const close = () => { ov.remove(); lockScroll(false); if (vv) { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); } document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    const pick = (pl) => { close(); choose(pl); };
    const fill = () => pickFill(list, inp.value, pick, st);
    back.addEventListener("click", close);
    inp.addEventListener("input", () => { st.mode = null; fill(); list.scrollTop = 0; });
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { const f = list.querySelector(".pk-row"); if (f) f.click(); } });
    fill();
    inp.focus();
  }
  function cmpCrest(p, cls) {
    if (!p || !p.logo) return null;
    const i = el("img", cls); i.src = p.logo; i.alt = ""; i.loading = "lazy"; i.decoding = "async";
    i.addEventListener("error", () => { i.style.display = "none"; });
    return i;
  }
  function cmpNote(t) { const n = $("cmpxNote"); if (n) n.textContent = t || ""; }

  const CMP_DASH = "—";
  const cmpNum = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
  const cmpEur = (n) => money(n) + " €";
  const cmpDiff = (n) => (n === 0 ? "0 €" : (n > 0 ? "▲ +" : "▼ −") + formatDots(Math.abs(n)) + " €");
  const cmpDec = (n) => n.toFixed(1).replace(".", ",");
  const cmpPct = (n) => n + "%";
  function cmpCell(v, fmt) { const n = cmpNum(v); return n == null ? { v: null, t: CMP_DASH } : { v: n, t: fmt(n) }; }
  function cmpDet(res, key, fmt, loading) {
    if (loading) return { v: null, t: "…" };
    return cmpCell(res && res.c ? res.c[key] : null, fmt);
  }
  function cmpChips(p) {
    const wrap = el("span", "cmpx-chips");
    const f = (p.fitness || []).slice(0, 5);
    if (!f.length) { wrap.textContent = CMP_DASH; return wrap; }
    f.forEach((v) => {
      const na = v === null || v === undefined || v === "" || v === "-" || v === "–";
      wrap.appendChild(el("span", na ? "ficha-chip cmpx-na" : "ficha-chip pt-" + ptClass(v), na ? "–" : String(v)));
    });
    return wrap;
  }

  function cmpTeamNode(p) {
    const w = el("span", "cmpx-team");
    const c = cmpCrest(p, "cmpx-teamcrest"); if (c) w.appendChild(c);
    w.appendChild(el("span", "cmpx-teamname", p.team || CMP_DASH));
    return clubLink(w, p.team);
  }

  // ---------- Minutos reales de FotMob (goles, asistencias, tarjetas, entradas y salidas) ----------
  // Se piden por partido (/fm-partido, caché de borde) y se guardan en el dispositivo: un partido terminado no cambia.
  const CMP_FM_KEY = "gf:cmp:fm:v1";
  let cmpFmStore = null; const cmpFmBusy = {};
  function cmpFmGet() { if (!cmpFmStore) cmpFmStore = cmpGet(CMP_FM_KEY, {}) || {}; return cmpFmStore; }
  const cmpFmKey = (m) => (m && m.dt && m.hm && m.aw ? m.dt + "|" + m.hm + "|" + m.aw : "");
  async function cmpFmFetch(m) {
    const k = cmpFmKey(m);
    if (!k) return;
    const st = cmpFmGet();
    if (st[k] && st[k].ev) return;
    if (cmpFmBusy[k]) return cmpFmBusy[k];
    cmpFmBusy[k] = (async () => {
      try {
        const r = await Promise.race([fetch(API + "/fm-partido?d=" + m.dt + "&h=" + encodeURIComponent(m.hm) + "&a=" + encodeURIComponent(m.aw)), new Promise((_, rej) => setTimeout(() => rej(new Error("tiempo")), 15000))]);
        const d = await r.json();
        if (d && d.ev) {
          st[k] = { t: Date.now(), ev: d.ev };
          const ks = Object.keys(st);
          if (ks.length > 40) ks.sort((x, y) => (st[x].t || 0) - (st[y].t || 0)).slice(0, ks.length - 40).forEach((x) => { delete st[x]; });
          cmpSet(CMP_FM_KEY, st);
        }
      } catch (e) {}
      delete cmpFmBusy[k];
    })();
    return cmpFmBusy[k];
  }
  // Datos del jugador en un partido a partir del partido de FotMob. Si no se le encuentra con seguridad, null.
  function cmpFmPlayer(m, name) {
    const k = cmpFmKey(m);
    const e = k && cmpFmGet()[k] && cmpFmGet()[k].ev;
    if (!e) return null;
    const sd = m.h ? e.home : e.away;
    if (!sd) return null;
    const nt = cmpTok(name);
    if (!nt.length) return null;
    const all = (sd.st || []).map((x) => [x, 1]).concat((sd.sb || []).map((x) => [x, 0]));
    let hits = all.filter(([x]) => { const t = cmpTok(x[1]); return nt.every((w) => t.indexOf(w) >= 0); });
    if (hits.length > 1) { const ex = hits.filter(([x]) => cmpTok(x[1]).length === nt.length); if (ex.length === 1) hits = ex; }
    if (hits.length !== 1) return null;
    const [pl, starter] = hits[0], id = pl[0];
    const mm = (x) => ({ m: x.m, x: x.x || 0 });
    const outE = (e.s || []).find((x) => x.o === id), inE = (e.s || []).find((x) => x.i === id);
    return {
      starter: !!starter, rating: pl[2],
      goals: (e.g || []).filter((x) => x.p === id && !x.og).map(mm),
      assists: (e.g || []).filter((x) => x.as === id).map(mm),
      yc: (e.c || []).filter((x) => x.p === id && /yellow/i.test(x.k) && !/red/i.test(x.k)).map(mm),
      rc: (e.c || []).filter((x) => x.p === id && /red/i.test(x.k)).map(mm),
      out: outE ? mm(outE) : null, inn: inE ? mm(inE) : null,
    };
  }
  function cmpTok(n) { return String(n || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").split(" ").filter(Boolean); }
  const cmpMin = (x) => x.m + (x.x ? "+" + x.x : "") + "'";
  // Pide a FotMob los partidos que se ven (rápido) y luego el resto de la temporada (para el resumen).
  async function cmpFmLoad(a, b, ra, rb, rangeN) {
    const mk = (r) => (r && r.c && Array.isArray(r.c.ms) ? r.c.ms : []);
    const la = mk(ra), lb = mk(rb);
    const rs = Array.from(new Set(la.map((m) => m.r).concat(lb.map((m) => m.r)))).sort((x, y) => y - x);
    const vis = rangeN > 0 ? rs.slice(0, rangeN) : rs;
    const pick = (rr) => la.filter((m) => rr.indexOf(m.r) >= 0).concat(lb.filter((m) => rr.indexOf(m.r) >= 0));
    const pool = async (list) => {
      const uniq = []; const seen = {};
      list.forEach((m) => { const k = cmpFmKey(m); if (k && !seen[k] && !(cmpFmGet()[k] && cmpFmGet()[k].ev)) { seen[k] = 1; uniq.push(m); } });
      let i = 0;
      const worker = async () => { while (i < uniq.length) { const m = uniq[i++]; await cmpFmFetch(m); } };
      await Promise.all([worker(), worker(), worker()]);
      return uniq.length;
    };
    const n1 = await pool(pick(vis));
    if (n1) cmpFmRepaint(a, b);
    const n2 = await pool(la.concat(lb));
    if (n2) cmpFmRepaint(a, b);
  }
  function cmpFmRepaint(a, b) {
    if (currentTab !== "comparador" || !cmpFind(cmpSel.a) || String(cmpSel.a) !== String(a.id) || String(cmpSel.b) !== String(b.id)) return;
    const sy = window.scrollY;
    cmpPaintTable();
    try { if (window.scrollY !== sy) window.scrollTo(0, sy); } catch (e) {}
  }

  let cmpRange = 5; // siempre empieza en "Últimos 5"
  // ---------- Calendario (football-data vía /calendario): próximos partidos con día y hora ----------
  let cmpCal = null, cmpCalBusy = false;
  async function cmpCalLoad() {
    if (cmpCal || cmpCalBusy) return;
    cmpCalBusy = true;
    try { const d = await (await fetch(API + "/calendario")).json(); if (d && d.teams && Array.isArray(d.matches)) cmpCal = d; } catch (e) {}
    cmpCalBusy = false;
  }
  function cmpTeamFixtures(team) {
    if (!cmpCal || !team) return [];
    const tc = teamCanon(team), out = [];
    cmpCal.matches.forEach((r) => {
      const h = cmpCal.teams[r[1]], a = cmpCal.teams[r[2]];
      if (!h || !a) return;
      const isH = teamCanon(h.n) === tc;
      if (!isH && teamCanon(a.n) !== tc) return;
      const d = new Date(r[3]), ok = !isNaN(d.getTime());
      out.push({ r: r[0], h: isH ? 1 : 0, rv: isH ? a.n : h.n, crest: isH ? a.c : h.c, utc: ok ? d.getTime() : 0, tbc: ok && d.getUTCHours() === 0 && d.getUTCMinutes() === 0, st: String(r[4] || "") });
    });
    return out;
  }
  const CMP_DONE = /FINISHED|AWARDED/, CMP_OFF = /POSTPONED|SUSPENDED|CANCELLED/;
  function cmpNextFixture(fx) {
    return fx.filter((f) => !CMP_DONE.test(f.st) && !CMP_OFF.test(f.st)).sort((x, y) => (x.utc || 9e15) - (y.utc || 9e15))[0] || null;
  }
  function cmpWhen(f) {
    if (CMP_OFF.test(f.st)) return "Aplazado";
    if (/IN_PLAY|PAUSED|LIVE/.test(f.st)) return "En juego";
    if (!f.utc) return "Fecha por confirmar";
    const d = new Date(f.utc), tz = { timeZone: "Europe/Madrid" };
    const ymd = (x) => new Intl.DateTimeFormat("en-CA", tz).format(x);
    const day = ymd(d), today = ymd(new Date()), tom = ymd(new Date(Date.now() + 864e5));
    let ds;
    if (day === today) ds = "Hoy"; else if (day === tom) ds = "Mañana";
    else { ds = new Intl.DateTimeFormat("es-ES", Object.assign({ weekday: "short", day: "numeric", month: "short" }, tz)).format(d).replace(/\./g, "").replace(",", ""); ds = ds.charAt(0).toUpperCase() + ds.slice(1); }
    const hm = f.tbc ? "" : new Intl.DateTimeFormat("es-ES", Object.assign({ hour: "2-digit", minute: "2-digit", hour12: false }, tz)).format(d);
    return ds + (hm ? " · " + hm : " · hora por confirmar");
  }
  function cmpFixtureCell(f, right) {
    const c = el("span", "cmp2-cell cmpx-mcell" + (right ? " right" : ""));
    if (!f) { c.appendChild(el("span", "cmpx-mna", "Sin datos")); return c; }
    const rl = el("span", "cmpx-mrival");
    if (f.crest) { const ci = el("img", "cmpx-mcrest"); ci.src = f.crest; ci.alt = ""; ci.loading = "lazy"; ci.addEventListener("error", () => { ci.style.display = "none"; }); rl.appendChild(clubLink(ci, f.rv)); }
    rl.appendChild(clubLink(el("span", null, f.rv + " · " + (f.h ? "Casa" : "Fuera")), f.rv));
    c.appendChild(rl);
    const done = CMP_DONE.test(f.st);
    c.appendChild(el("span", "cmpx-fx" + (done ? " done" : ""), done ? "Jugado · puntos pendientes" : "📅 " + cmpWhen(f)));
    return c;
  }
  function cmpRepaintTable() {
    if (!cmpInit || currentTab !== "comparador") return;
    const sy = window.scrollY;
    cmpPaintTable();
    try { if (window.scrollY !== sy) window.scrollTo(0, sy); } catch (e) {}
  }

  function cmpMatchCell(m, right, fmd, win) {
    const c = el("span", "cmp2-cell cmpx-mcell" + (right ? " right" : "") + (win ? " win" : ""));
    if (!m) { c.appendChild(el("span", "cmpx-mna", CMP_DASH)); return c; }
    const rl = el("span", "cmpx-mrival");
    const rlogo = (all || []).find((x) => x.logo && x.team && teamCanon(x.team) === teamCanon(m.rv));
    if (rlogo) { const ci = el("img", "cmpx-mcrest"); ci.src = rlogo.logo; ci.alt = ""; ci.loading = "lazy"; ci.addEventListener("error", () => { ci.style.display = "none"; }); rl.appendChild(clubLink(ci, m.rv)); }
    rl.appendChild(clubLink(el("span", null, (m.rv || CMP_DASH) + " · " + (m.h ? "Casa" : "Fuera")), m.rv));
    c.appendChild(rl);
    const ln = el("span", "cmpx-mline");
    const pc = el("span", "cmpx-pts " + (m.pt != null ? "pt-" + ptClass(m.pt) : "cmpx-na") + (m.calc ? " cmpx-calc" : ""), m.pt != null ? String(m.pt) : "–");
    if (m.calc) pc.title = "Calculado con las reglas de tu liga (Futmondo solo publica los 5 últimos partidos)";
    ln.appendChild(pc);
    const fm = fmd;
    let tg, cls = "";
    if (m.mn <= 0) { tg = "No jugó"; cls = " out"; }
    else if (m.sb) { tg = fm && fm.inn ? "▲ Entra · " + cmpMin(fm.inn) : "▲ Entra · jugó " + m.mn + "'"; cls = " in"; }
    else if (m.mn >= 85 && !(fm && fm.out)) { tg = "90'"; }
    else { tg = "▼ Sale · " + (fm && fm.out ? cmpMin(fm.out) : m.mn + "'"); cls = " out"; }
    ln.appendChild(el("span", "cmpx-mtag" + cls, tg));
    c.appendChild(ln);
    // Barra de minutos jugados (dato real de Futmondo: minutos sobre 90)
    if (m.mn > 0) {
      const mb = el("span", "cmpx-mbar" + (m.sb ? " sb" : ""));
      mb.title = m.mn + " min";
      const bi = el("i"); bi.style.setProperty("--w", Math.max(4, Math.min(100, Math.round((m.mn / 90) * 100))) + "%");
      mb.appendChild(bi);
      c.appendChild(mb);
    }
    const evs = el("span", "cmpx-evs");
    // Icono + palabra + minutos (si FotMob los tiene); sin minutos, "2 goles".
    const chip = (cls2, ico, n, list, one, many) => evs.appendChild(el("span", "cmpx-evc " + cls2, ico + " " + (list && list.length === n ? (n > 1 ? many : one) + " " + list.map(cmpMin).join(" ") : n > 1 ? n + " " + (many === "Asist." ? "asist." : many.toLowerCase()) : one)));
    if (m.g) chip("g", "⚽", m.g, fm && fm.goals, "Gol", "Goles");
    if (m.a) chip("a", "👟", m.a, fm && fm.assists, "Asist.", "Asist.");
    if (m.y) chip("y", "🟨", m.y, fm && fm.yc, "Amarilla", "Amarillas");
    if (m.rd) chip("r", "🟥", m.rd, fm && fm.rc, "Roja", "Rojas");
    if (evs.firstChild) c.appendChild(evs);
    return c;
  }
  let cmpAnimKey = "";
  function cmpMatchRows(box, a, b, ra, rb) {
    box.innerHTML = "";
    // La animación de entrada solo se ve al abrir una comparación o cambiar el rango; los repintados del mercado no la repiten.
    const animKey = a.id + "|" + b.id + "|" + cmpRange;
    const anim = animKey !== cmpAnimKey;
    cmpAnimKey = animKey;
    let rowN = 0;
    const la = ra && ra.c && Array.isArray(ra.c.ms) ? ra.c.ms : [];
    const lb = rb && rb.c && Array.isArray(rb.c.ms) ? rb.c.ms : [];
    const fa = cmpTeamFixtures(a.team), fb = cmpTeamFixtures(b.team);
    const rs = Array.from(new Set(la.map((m) => m.r).concat(lb.map((m) => m.r)))).sort((x, y) => y - x);
    // Próximos partidos (aún sin jugar): arriba, con día y hora; no cuentan en "Últimos N"
    const nx = [cmpNextFixture(fa), cmpNextFixture(fb)];
    const upR = Array.from(new Set(nx.filter(Boolean).map((f) => f.r))).filter((r) => !la.some((m) => m.r === r) && !lb.some((m) => m.r === r)).sort((x, y) => y - x);
    if (!rs.length && !upR.length) { box.appendChild(el("p", "muted small cmpx-hint", "Sin partidos de Futmondo todavía.")); return; }
    const n = cmpRange;
    const shown = n > 0 ? rs.slice(0, n) : rs;
    const row = (r, up) => {
      const rw = el("div", "cmp2-row cmpx-mrow" + (up ? " cmpx-next" : "") + (anim ? " anim" : ""));
      rw.style.setProperty("--i", String(Math.min(rowN++, 10)));
      const ma = la.find((m) => m.r === r), mb = lb.find((m) => m.r === r);
      const pa = ma ? ma.pt : null, pb = mb ? mb.pt : null;
      const winA = pa != null && pb != null && pa > pb, winB = pa != null && pb != null && pb > pa;
      rw.appendChild(ma ? cmpMatchCell(ma, false, ra && ra.c ? cmpFmPlayer(ma, ra.c.nm) : null, winA) : cmpFixtureCell(fa.find((f) => f.r === r), false));
      const lab = el("span", "cmp2-lab cmpx-mj"); lab.appendChild(el("span", null, "J" + r)); if (up) lab.appendChild(el("small", null, "Próximo"));
      rw.appendChild(lab);
      rw.appendChild(mb ? cmpMatchCell(mb, true, rb && rb.c ? cmpFmPlayer(mb, rb.c.nm) : null, winB) : cmpFixtureCell(fb.find((f) => f.r === r), true));
      box.appendChild(rw);
    };
    upR.forEach((r) => row(r, true));
    shown.forEach((r) => row(r, false));
  }
  function cmpPaintMatches(out, a, b, ra, rb) {
    if (ra === undefined || rb === undefined) return; // aún cargando
    if (!(ra && ra.c) && !(rb && rb.c)) return;
    const wrap = el("div", "cmpx-matches");
    const head = el("div", "cmpx-head cmpx-mhead");
    head.appendChild(el("span", null, "Partidos"));
    const sel = el("select", "cmpx-range");
    sel.setAttribute("aria-label", "Cuántos partidos ver");
    const total = Math.max((ra && ra.c && ra.c.ms ? ra.c.ms.length : 0), (rb && rb.c && rb.c.ms ? rb.c.ms.length : 0));
    [[5, "Últimos 5"], [10, "Últimos 10"], [0, "Todos" + (total ? " (" + total + ")" : "")]].forEach(([v, t]) => {
      const o = el("option", null, t); o.value = String(v); sel.appendChild(o);
    });
    sel.value = String(cmpRange);
    const body = el("div", "cmpx-mbody");
    sel.addEventListener("change", () => { cmpRange = Number(sel.value); cmpMatchRows(body, a, b, ra, rb); cmpFmLoad(a, b, ra, rb, cmpRange); });
    head.appendChild(sel);
    wrap.appendChild(head);
    wrap.appendChild(body);
    cmpMatchRows(body, a, b, ra, rb);
    out.appendChild(wrap);
  }

  // Resumen: 2 datos que se deducen de los partidos reales de la temporada (nada inventado; sin datos suficientes no se dice nada).
  // Posición de su media entre los jugadores de LaLiga con 5+ partidos (datos del mercado de Futmondo).
  function cmpTopPct(avg) {
    const l = (all || []).filter((x) => x.matches >= 5 && cmpNum(x.avg) != null).map((x) => Number(x.avg));
    if (l.length < 60 || cmpNum(avg) == null) return null;
    return Math.max(1, Math.round(((l.filter((v) => v > avg).length + 1) / l.length) * 100));
  }
  const cmpAvg1 = (arr) => (arr.length ? arr.reduce((t, v) => t + v, 0) / arr.length : null);
  // Dos datos del jugador, uno de "cómo juega" (A) y otro de "cómo rinde" (B). Todo sale de sus partidos reales; sin datos, no se dice.
  function cmpInsights(c, pl) {
    const all0 = c && Array.isArray(c.ms) ? c.ms : [];
    const ms = all0.filter((m) => m.mn > 0);
    const mm = pl ? minsOf(pl) : null;
    const N = ms.length, T = mm && mm.n >= 4 && mm.n >= N ? mm.n : all0.length;
    if (T >= 3 && N < 3) return [["⚠", "Solo ha jugado <b>" + N + " de " + T + "</b> partidos"]];
    if (N < 3) return [];
    const starters = ms.filter((m) => !m.sb), subs = ms.filter((m) => m.sb);
    const swapped = starters.filter((m) => m.mn < 85);
    const avgOut = swapped.length ? Math.round(swapped.reduce((t, m) => t + m.mn, 0) / swapped.length) : 0;
    const ptsL = ms.filter((m) => m.pt != null);
    const avgS = pl && cmpNum(pl.avg) != null ? Number(pl.avg) : cmpAvg1(ptsL.map((m) => m.pt));
    const top = cmpTopPct(avgS);
    const good = top != null && top <= 25 && N >= 5;
    const dec = (v) => cmpDec(v);
    // Minutos reales de FotMob (solo si se han podido leer casi todos los partidos del jugador)
    const fmL = ms.map((m) => ({ m, f: c.nm ? cmpFmPlayer(m, c.nm) : null }));
    const fmOk = fmL.filter((x) => x.f).length / N >= 0.8;
    const subsF = fmL.filter((x) => x.m.sb && x.f && x.f.inn);
    const avgIn = subsF.length ? Math.round(subsF.reduce((t, x) => t + x.f.inn.m, 0) / subsF.length) : 0;
    const outsF = fmL.filter((x) => !x.m.sb && x.f && x.f.out);
    const gmins = fmOk ? fmL.reduce((t, x) => t.concat(x.f ? x.f.goals.map((g) => g.m) : []), []) : [];
    const A = [], B = [];
    // ----- A: cómo juega -----
    if (starters.length >= 3 && swapped.length / starters.length >= 0.5) {
      const ex = fmOk && outsF.length === swapped.length && outsF.length ? Math.round(outsF.reduce((t, x) => t + x.f.out.m, 0) / outsF.length) : avgOut;
      const base = (swapped.length / starters.length >= 0.8 ? "Titular al que casi siempre sustituyen" : "Titular al que sustituyen a menudo") + " (<b>" + swapped.length + " de " + starters.length + "</b>, sobre el <b>min. " + ex + "</b>)";
      if (good) A.push(["🔄", base + ", pero puntúa bien: media <b>" + dec(avgS) + "</b> (top <b>" + top + " %</b>)"]);
      else A.push(["🔄", base]);
    }
    const part = subs.filter((m) => m.g || m.a).length;
    if (subs.length >= 2 && (part >= 2 || part / subs.length >= 0.5)) A.push(["🔥", "Buen revulsivo: entra" + (fmOk && subsF.length >= 2 ? " sobre el <b>min. " + avgIn + "</b>" : " desde el banquillo") + " y participa en gol en <b>" + part + " de " + subs.length + "</b> partidos"]);
    if (T >= 4 && N / T < 0.5) A.push(["⚠", "Juega poco: <b>" + N + " de " + T + "</b> partidos de su equipo" + (subs.length / N >= 0.5 ? ", casi siempre desde el banquillo" : "")]);
    if (subs.length / N >= 0.5) A.push(["🔼", "Suele salir desde el banquillo: <b>" + subs.length + " de " + N + "</b> partidos" + (subsF.length >= 2 ? ", entra sobre el <b>min. " + avgIn + "</b>" : "")]);
    if (starters.length >= 3 && swapped.length / starters.length <= 0.2) A.push(["✅", "Intocable: juega los 90' en <b>" + (starters.length - swapped.length) + " de " + starters.length + "</b> titularidades" + (good ? " y puntúa bien (media <b>" + dec(avgS) + "</b>)" : "")]);
    // ----- B: cómo rinde -----
    if (gmins.length >= 3) {
      const late = gmins.filter((m) => m >= 70).length, s2 = gmins.filter((m) => m > 45).length;
      if (late / gmins.length >= 0.5) B.push(["⚽", "Sus goles llegan tarde: <b>" + late + " de " + gmins.length + "</b> después del min. 70"]);
      else if (s2 / gmins.length >= 0.7) B.push(["⚽", "Marca sobre todo en la 2ª parte: <b>" + s2 + " de " + gmins.length + "</b> goles"]);
      else if ((gmins.length - s2) / gmins.length >= 0.7) B.push(["⚽", "Marca sobre todo en la 1ª parte: <b>" + (gmins.length - s2) + " de " + gmins.length + "</b> goles"]);
    }
    const gm = ms.filter((m) => m.g).length, gt = ms.reduce((t, m) => t + m.g, 0);
    if (N >= 4 && gm / N >= 0.4) B.push(["⚽", "Marca en <b>" + gm + " de " + N + "</b> partidos (" + gt + (gt === 1 ? " gol" : " goles") + ")"]);
    const am = ms.filter((m) => m.a).length;
    if (N >= 4 && am / N >= 0.4) B.push(["👟", "Da asistencia en <b>" + am + " de " + N + "</b> partidos"]);
    const hi = ptsL.filter((m) => m.pt >= 10).length;
    if (N >= 4 && hi / N >= 0.5) B.push(["⭐", "Puntúa 10 o más en <b>" + hi + " de " + N + "</b> partidos"]);
    const rec = ptsL.slice().sort((x, y) => y.r - x.r).slice(0, 3);
    if (N >= 6 && rec.length === 3 && avgS != null) {
      const a3 = cmpAvg1(rec.map((m) => m.pt));
      if (a3 - avgS >= 3) B.push(["📈", "En racha: media <b>" + dec(a3) + "</b> en sus 3 últimos partidos (temporada " + dec(avgS) + ")"]);
      else if (avgS - a3 >= 3) B.push(["📉", "Viene a la baja: media <b>" + dec(a3) + "</b> en sus 3 últimos partidos (temporada " + dec(avgS) + ")"]);
    }
    const hp = ptsL.filter((m) => m.h).map((m) => m.pt), ap = ptsL.filter((m) => !m.h).map((m) => m.pt);
    if (hp.length >= 2 && ap.length >= 2) {
      const dh = cmpAvg1(hp), da = cmpAvg1(ap);
      if (dh - da >= 3) B.push(["🏠", "Rinde más en casa: media <b>" + dec(dh) + "</b> en casa y <b>" + dec(da) + "</b> fuera"]);
      else if (da - dh >= 3) B.push(["✈", "Rinde más fuera: media <b>" + dec(da) + "</b> fuera y <b>" + dec(dh) + "</b> en casa"]);
    }
    if (N >= 5 && avgS != null && ptsL.filter((m) => m.pt >= 5).length / N >= 0.8) B.push(["📊", "Muy regular: puntúa 5 o más en <b>" + ptsL.filter((m) => m.pt >= 5).length + " de " + N + "</b> partidos"]);
    const yc = ms.filter((m) => m.y).length;
    if (yc >= 3) B.push(["🟨", "Amarilla en <b>" + yc + "</b> partidos"]);
    if (good && !A.some((x) => /puntúa bien/.test(x[1]))) B.push(["⭐", "Puntúa bien: media <b>" + dec(avgS) + "</b>, entre el <b>" + top + " %</b> mejor de LaLiga"]);
    if (!good && top != null && top >= 70 && N >= 5 && avgS != null) B.push(["📉", "Le cuesta puntuar: media <b>" + dec(avgS) + "</b>, por debajo de la mayoría en LaLiga"]);
    if (ptsL.length) {
      const best = ptsL.slice().sort((x, y) => y.pt - x.pt || y.r - x.r)[0];
      B.push(["⭐", "Su mejor partido: <b>J" + best.r + "</b> con <b>" + best.pt + " pts</b>" + (best.rv ? " ante " + best.rv : "")]);
    }
    // Uno de cada tipo si se puede; si no, dos del mismo
    const out = [];
    if (A.length) out.push(A[0]);
    if (B.length) out.push(B[0]);
    A.slice(1).concat(B.slice(1)).forEach((x) => { if (out.length < 2) out.push(x); });
    return out.slice(0, 2);
  }
  function cmpPaintSummary(out, a, b, ra, rb) {
    if (ra === undefined || rb === undefined) return;
    const items = [[a, cmpInsights(ra && ra.c, a)], [b, cmpInsights(rb && rb.c, b)]].filter((x) => x[1].length);
    if (!items.length) return;
    const wrap = el("div", "cmpx-sum");
    wrap.appendChild(el("div", "cmpx-head", "Resumen"));
    items.forEach(([p, ins]) => {
      const blk = el("div", "cmpx-sumblock " + (p === a ? "cmpx-sum-a" : "cmpx-sum-b"));
      const ph = el("span", "cmpx-sumph"); ph.appendChild(photoImg(p.photo)); blk.appendChild(ph);
      const body = el("div", "cmpx-sumbody");
      body.appendChild(el("div", "cmpx-sumname", p.name));
      ins.forEach(([ico, html]) => {
        const ln = el("div", "cmpx-sumline");
        ln.appendChild(el("span", "cmpx-sumico"));
        const tx = el("span", "cmpx-sumtx"); tx.innerHTML = html; ln.appendChild(tx);
        body.appendChild(ln);
      });
      blk.appendChild(body);
      wrap.appendChild(blk);
    });
    out.appendChild(wrap);
  }

  function cmpPaintTable() {
    const out = $("cmpxOut");
    if (!out) return;
    out.innerHTML = "";
    const a = cmpFind(cmpSel.a), b = cmpFind(cmpSel.b);
    if (!a || !b) { out.appendChild(el("p", "muted small cmpx-hint", "Elige dos jugadores para compararlos.")); return; }
    const ra = a.id in cmpDetail ? cmpDetail[a.id] : undefined;
    const rb = b.id in cmpDetail ? cmpDetail[b.id] : undefined;
    const la = ra === undefined, lb = rb === undefined;
    const posOf = (p) => (roleBadge(p.role) || CMP_DASH) + (roleBadge(p.role2) ? " / " + roleBadge(p.role2) : "");
    const stat = (lab, ca, cb, win, tone, bar) => ({ lab, ca, cb, win: !!win, tone, bar: !!bar });
    const rows = [
      stat("Equipo", { v: null, node: cmpTeamNode(a) }, { v: null, node: cmpTeamNode(b) }),
      stat("Posición", { v: null, t: posOf(a) }, { v: null, t: posOf(b) }),
      ...(la || lb || (cmpNum(ra && ra.c && ra.c.age) != null && cmpNum(rb && rb.c && rb.c.age) != null) ? [stat("Edad", cmpDet(ra, "age", (n) => n + " años", la), cmpDet(rb, "age", (n) => n + " años", lb))] : []),
      { head: "Valor" },
      stat("Actual", cmpCell(a.value, cmpEur), cmpCell(b.value, cmpEur), false, null, true),
      stat("Hoy", cmpCell(a.change, cmpDiff), cmpCell(b.change, cmpDiff), false, "diff"),
      stat("5 días", cmpDet(ra, "v5", cmpDiff, la), cmpDet(rb, "v5", cmpDiff, lb), false, "diff"),
      stat("30 días", cmpDet(ra, "v30", cmpDiff, la), cmpDet(rb, "v30", cmpDiff, lb), false, "diff"),
      stat("Temporada", cmpDet(ra, "vT", cmpDiff, la), cmpDet(rb, "vT", cmpDiff, lb), false, "diff"),
      { head: "Rendimiento" },
      stat("Puntos", cmpCell(a.points, String), cmpCell(b.points, String), true),
      stat("Media", cmpCell(a.avg, cmpDec), cmpCell(b.avg, cmpDec), true),
      stat("Partidos", cmpCell(a.matches, String), cmpCell(b.matches, String)),
      stat("Goles", cmpDet(ra, "goals", String, la), cmpDet(rb, "goals", String, lb), true),
      stat("Asistencias", cmpDet(ra, "assists", String, la), cmpDet(rb, "assists", String, lb), true),
      { head: "Juega" },
      stat("Titular", cmpDet(ra, "pctStart", cmpPct, la), cmpDet(rb, "pctStart", cmpPct, lb), true),
      stat("Minutos", cmpDet(ra, "pctMin", cmpPct, la), cmpDet(rb, "pctMin", cmpPct, lb), true),
      stat("Min./partido", cmpDet(ra, "avgMin", (n) => cmpDec(n).replace(",0", ""), la), cmpDet(rb, "avgMin", (n) => cmpDec(n).replace(",0", ""), lb), true),
      stat("Prob. jugar", cmpCell(a.prob, cmpPct), cmpCell(b.prob, cmpPct), true),
      stat("Estado", { v: null, t: statusLabel(a.status) }, { v: null, t: statusLabel(b.status) }),
    ];
    const box = el("div", "cmp2-stats");
    rows.forEach((r) => {
      if (r.head) { box.appendChild(el("div", "cmpx-head", r.head)); return; }
      const wa = r.win && r.ca.v != null && r.cb.v != null && r.ca.v > r.cb.v;
      const wb = r.win && r.ca.v != null && r.cb.v != null && r.cb.v > r.ca.v;
      const tone = (c) => (r.tone === "diff" && c.v != null ? (c.v > 0 ? " cmpx-up" : c.v < 0 ? " cmpx-dn" : "") : "");
      const row = el("div", "cmp2-row");
      const ca = el("span", "cmp2-cell" + (wa ? " win" : "") + tone(r.ca));
      if (r.ca.node) ca.appendChild(r.ca.node); else ca.textContent = r.ca.t;
      const cb = el("span", "cmp2-cell right" + (wb ? " win" : "") + tone(r.cb));
      if (r.cb.node) cb.appendChild(r.cb.node); else cb.textContent = r.cb.t;
      // Barra proporcional (solo con dos datos reales)
      if ((r.win || r.bar) && r.ca.v != null && r.cb.v != null) {
        const mx = Math.max(Math.abs(r.ca.v), Math.abs(r.cb.v));
        if (mx > 0) [[ca, r.ca.v, wa], [cb, r.cb.v, wb]].forEach(([cell, v, w]) => {
          cell.classList.add("hasbar");
          const bar = el("span", "cmpx-bar" + (w ? " win" : ""));
          const fill = el("i"); fill.style.width = Math.max(4, Math.round(Math.abs(v) / mx * 100)) + "%";
          bar.appendChild(fill); cell.appendChild(bar);
        });
      }
      row.appendChild(ca);
      row.appendChild(el("span", "cmp2-lab", r.lab));
      row.appendChild(cb);
      box.appendChild(row);
    });
    out.appendChild(box);

    cmpPaintMatches(out, a, b, ra, rb);
    cmpPaintSummary(out, a, b, ra, rb);

    // Avisos del detalle (último dato bueno / fallo) con reintento
    const bad = [ra, rb].some((r) => r === null || (r && r.partial));
    const old = [ra, rb].find((r) => r && r.stale);
    if (bad || old) {
      const nt = el("div", "cmpx-warn");
      nt.appendChild(el("span", null, bad ? "No se pudo cargar todo el detalle." : "Detalle guardado del " + fmtDia(old.c.t) + "."));
      const rt = el("button", "cmpx-retry", "Reintentar");
      rt.type = "button";
      rt.addEventListener("click", () => cmpLoadDetail(false));
      nt.appendChild(rt);
      out.appendChild(nt);
    }

    // Guardar / quitar esta comparación
    const idx = cmpSavedIdx(a, b);
    const sv = el("button", "cmpx-save" + (idx >= 0 ? " on" : ""), idx >= 0 ? "★ Guardada · quitar" : "☆ Guardar comparación");
    sv.type = "button";
    sv.addEventListener("click", () => {
      const list = cmpSaved();
      const i = cmpSavedIdx(a, b);
      if (i >= 0) {
        list.splice(i, 1);
        cmpSet(CMP_SAVED_KEY, list.slice(0, 30));
        cmpPaintTable();
        cmpPaintSaved();
        return;
      }
      list.unshift({ a: { id: String(a.id), name: a.name }, b: { id: String(b.id), name: b.name }, t: Date.now() });
      cmpSet(CMP_SAVED_KEY, list.slice(0, 30));
      // Al guardar se cierra la comparación para poder empezar otra sin tener que pulsar nada.
      cmpSel.a = null; cmpSel.b = null; cmpSet(CMP_SEL_KEY, cmpSel);
      cmpDetail = {}; cmpSeq++;
      cmpNote("Comparación guardada. Elige otros dos jugadores cuando quieras.");
      cmpPaint();
      try { window.scrollTo(0, 0); } catch (e) {}
    });
    out.appendChild(sv);
  }

  function cmpPaintSaved() {
    const box = $("cmpxSaved");
    if (!box) return;
    box.innerHTML = "";
    const list = cmpSaved();
    if (!list.length) return;
    box.appendChild(el("h3", "estado-title", "Guardadas"));
    list.forEach((s) => {
      const row = el("div", "cmpx-sv");
      const open = el("button", "cmpx-sv-open");
      open.type = "button";
      [s.a, s.b].forEach((x, i) => {
        if (i) open.appendChild(el("span", "cmpx-sv-vs", "vs"));
        const p = cmpFind(x.id);
        const ph = el("span", "cmpx-sv-ph");
        ph.appendChild(photoImg(p && p.photo));
        open.appendChild(ph);
        const sc = cmpCrest(p, "cmpx-sv-crest"); if (sc) open.appendChild(sc);
        open.appendChild(el("span", "cmpx-sv-name", x.name || (p && p.name) || ""));
      });
      open.addEventListener("click", () => {
        if (!cmpFind(s.a.id) || !cmpFind(s.b.id)) { cmpNote("Uno de los jugadores ya no está en el mercado."); return; }
        cmpSel.a = String(s.a.id); cmpSel.b = String(s.b.id);
        cmpSet(CMP_SEL_KEY, cmpSel);
        cmpNote("");
        cmpPaint();
        cmpLoadDetail(false);
        window.scrollTo(0, 0);
      });
      const del = el("button", "cmpx-sv-del", "✕");
      del.type = "button";
      del.setAttribute("aria-label", "Borrar comparación guardada");
      del.addEventListener("click", () => {
        cmpSet(CMP_SAVED_KEY, cmpSaved().filter((x) => !(String(x.a.id) === String(s.a.id) && String(x.b.id) === String(s.b.id))));
        cmpPaintSaved();
        cmpPaintTable();
      });
      row.appendChild(open);
      row.appendChild(del);
      box.appendChild(row);
    });
  }

  function cmpPaint() {
    const pick = $("cmpxPick");
    if (!pick) return;
    pick.innerHTML = "";
    pick.appendChild(cmpSlot(cmpFind(cmpSel.a), "a"));
    pick.appendChild(el("div", "cmp2-vs", "VS"));
    pick.appendChild(cmpSlot(cmpFind(cmpSel.b), "b"));
    const bar = $("cmpxBar");
    if (bar) {
      bar.innerHTML = "";
      if (cmpSel.a || cmpSel.b) {
        const nb = el("button", "cmpx-new", "🔎 Buscar otros");
        nb.setAttribute("aria-label", "Salir de esta comparación y buscar otros jugadores");
        nb.type = "button";
        nb.addEventListener("click", () => {
          cmpSel.a = null; cmpSel.b = null; cmpSet(CMP_SEL_KEY, cmpSel);
          cmpDetail = {}; cmpSeq++; cmpNote("");
          cmpPaint();
        });
        bar.appendChild(nb);
      }
    }
    cmpPaintTable();
    cmpPaintSaved();
  }

  async function cmpLoadDetail(silent) {
    const a = cmpFind(cmpSel.a), b = cmpFind(cmpSel.b);
    if (!a || !b) return;
    const seq = ++cmpSeq;
    if (!silent) { cmpRange = 5; cmpDetail = {}; cmpPaintTable(); }
    const [x, y] = await Promise.all([cmpLoadOne(a.id), cmpLoadOne(b.id)]);
    if (seq !== cmpSeq) return;
    cmpDetail = {}; cmpDetail[a.id] = x; cmpDetail[b.id] = y;
    const sy = window.scrollY;
    cmpPaintTable();
    try { if (window.scrollY !== sy) window.scrollTo(0, sy); } catch (e) {}
    cmpFmLoad(a, b, x, y, cmpRange);
  }

  /* ---------- Calendario de dificultad: próximas 5 jornadas de cada equipo ----------
     Nivel del rival = cuántos puntos de nuestra liga suman de media los jugadores que se enfrentan a él
     (1 = concede muchos puntos, muy fácil · 5 = concede pocos, muy difícil). Datos de Futmondo. */
  let difData = null;
  let difOrden = "facil";
  async function initCalendarioDif() {
    const box = $("difBox"); if (!box) return;
    // Último calendario bueno guardado en el móvil: si la fuente falla al volver a entrar, se enseña ese (nunca "sin datos")
    if (!difData) { try { const g = JSON.parse(localStorage.getItem("gf_dif_v1") || "null"); if (g && g.equipos && g.equipos.length) difData = g; } catch (e) {} }
    if (difData) initCalendarioDifPinta(); else box.replaceChildren(el("p", "muted small", "Cargando calendario…"));
    try {
      const r = await fetch(API + "/dificultad"); const d = await r.json();
      if (d && d.equipos && d.equipos.length) { difData = d; try { localStorage.setItem("gf_dif_v1", JSON.stringify({ updatedAt: d.updatedAt, jornadas: d.jornadas, equipos: d.equipos })); } catch (e) {} }
    } catch (e) {}
    initCalendarioDifPinta();
  }
  function initCalendarioDifPinta() {
    const box = $("difBox"); if (!box) return;
    if (!difData) { box.replaceChildren(el("p", "muted small", "Todavía no hay datos del calendario. Se calculan solos varias veces al día.")); return; }
    const d = difData, NOM = ["", "Muy fácil", "Fácil", "Normal", "Difícil", "Muy difícil"];
    const frag = document.createDocumentFragment();
    const ley = el("div", "dif-ley");
    for (let n = 1; n <= 5; n++) { const i = el("span", "dif-k"); i.appendChild(el("i", "dif-n dif-" + n, String(n))); i.appendChild(document.createTextNode(NOM[n])); ley.appendChild(i); }
    frag.appendChild(ley);
    // Orden a elegir: calendario más fácil primero (por defecto) o más difícil primero. Sin cifras de media: solo el puesto.
    const ord = el("div", "dif-ord");
    [["facil", "Más fácil primero"], ["dificil", "Más difícil primero"]].forEach((o) => {
      const b = el("button", "dif-ob" + (difOrden === o[0] ? " on" : ""), o[1]); b.type = "button";
      b.addEventListener("click", () => { if (difOrden === o[0]) return; difOrden = o[0]; initCalendarioDifPinta(); });
      ord.appendChild(b);
    });
    frag.appendChild(ord);
    const sc = el("div", "dif-scroll"), tb = el("div", "dif-tb");
    tb.style.setProperty("--dif-cols", String(d.jornadas.length));
    const hd = el("div", "dif-row dif-hd");
    hd.appendChild(el("span", "dif-team", "Equipo"));
    d.jornadas.forEach((j) => hd.appendChild(el("span", "dif-c", "J" + j)));
    tb.appendChild(hd);
    const lista = d.equipos.slice(); if (difOrden === "dificil") lista.reverse();
    lista.forEach((e, k) => {
      const row = el("a", "dif-row"); row.href = "/equipos/" + teamSlug(e.team);
      const tm = el("span", "dif-team");
      tm.appendChild(el("i", "dif-pos", String(k + 1)));
      const lg = clubLogo(e.team, e.crest); if (lg) { const im = el("img"); im.src = lg; im.alt = ""; im.loading = "lazy"; tm.appendChild(im); }
      tm.appendChild(el("b", null, e.team));
      row.appendChild(tm);
      e.celdas.forEach((c) => {
        const cel = el("span", "dif-c" + (c && c.nivel ? " dif-" + c.nivel : " dif-0"));
        if (c) { if (c.crest) { const im = el("img"); im.src = clubLogo(c.rival, c.crest); im.alt = c.rival; im.title = c.rival; im.loading = "lazy"; cel.appendChild(im); } cel.appendChild(el("small", null, c.casa ? "Casa" : "Fuera")); cel.title = c.rival + (c.casa ? " (casa)" : " (fuera)") + (c.nivel ? " · " + NOM[c.nivel] : ""); }
        else cel.appendChild(el("small", null, "—"));
        row.appendChild(cel);
      });
      tb.appendChild(row);
    });
    sc.appendChild(tb); frag.appendChild(sc);
    frag.appendChild(el("p", "dif-note", "El color es la dificultad del rival: cuántos puntos de nuestra liga suman de media los jugadores que se enfrentan a él."));
    box.replaceChildren(frag);
  }
  async function initComparador() {
    if (!(all && all.length)) {
      try { const d = await (await fetch(API + "/mercado")).json(); if (Array.isArray(d.players)) all = d.players; if (d.updatedAt) lastMarketAt = d.updatedAt; } catch (e) {}
    }
    const out = $("cmpxOut");
    if (!(all && all.length)) {
      if (out) {
        out.innerHTML = "";
        out.appendChild(el("p", "muted", "No se pudo cargar la lista de jugadores."));
        const rt = el("button", "cmpx-retry", "Reintentar");
        rt.type = "button";
        rt.addEventListener("click", () => initComparador());
        out.appendChild(rt);
      }
      return;
    }
    if (!cmpInit) {
      cmpInit = true;
      const s = cmpGet(CMP_SEL_KEY, null);
      if (s && typeof s === "object" && s.at && Date.now() - s.at < CMP_SEL_MAX) { cmpSel.a = s.a || null; cmpSel.b = s.b || null; }
      else if (s) { try { localStorage.removeItem(CMP_SEL_KEY); } catch (e) {} }
    }
    cmpPaint();
    cmpLoadDetail(false);
    if (!cmpCal) cmpCalLoad().then(() => { if (cmpCal) cmpRepaintTable(); });
    if (!minsMap) loadMinutos().then(() => { if (minsMap) cmpRepaintTable(); });
  }
  // Si el mercado se refresca con el comparador abierto, se repinta en el sitio (sin mover el scroll).
  function cmpOnMarket() {
    if (!cmpInit || currentTab !== "comparador") return;
    // Si estás escribiendo o tienes la lista abierta, no se repinta: se perdería el campo y el teclado
    const pk = $("cmpxPick");
    if (pk && (pk.contains(document.activeElement) || pk.querySelector(".cmpx-pop:not([hidden])"))) return;
    const sy = window.scrollY;
    cmpPaint();
    try { if (window.scrollY !== sy) window.scrollTo(0, sy); } catch (e) {}
  }
  document.addEventListener("cx:swr", (ev) => {
    const u = (ev.detail && ev.detail.url) || "";
    if (cmpInit && currentTab === "comparador" && /\/jugador\?id=/.test(u)) cmpLoadDetail(true);
  });

  function updateTime(at) {
    const e = $("mercadoUpdated");
    if (e && at) e.textContent = "Actualizado " + fmtDia(at);
  }

  function setupClubs() {
    const box = $("mercClubs");
    if (!box || box.dataset.init) return;
    box.dataset.init = "1";
    const allBtn = el("button", "merc-club merc-club-all", "Todos");
    allBtn.type = "button";
    allBtn.title = "Todos los equipos";
    allBtn.addEventListener("click", () => setTeam(""));
    box.appendChild(allBtn);
    const map = {};
    all.forEach((p) => { if (p.team && p.logo && !map[p.team]) map[p.team] = p.logo; });
    Object.keys(map).sort((a, b) => a.localeCompare(b)).forEach((t) => {
      const btn = el("button", "merc-club");
      btn.type = "button";
      btn.title = t;
      const im = el("img", "merc-club-img"); im.src = map[t]; im.alt = t; im.loading = "lazy";
      btn.appendChild(im);
      btn.addEventListener("click", () => setTeam(teamFilter === t ? "" : t));
      box.appendChild(btn);
    });
  }

  function setTeam(t) {
    teamFilter = t || "";
    syncClubActive();
    sortMode = "all";
    document.querySelectorAll(".merc-segbtn").forEach((x) => x.classList.toggle("active", x.dataset.sort === "all"));
    shown = 18;
    // La tira de escudos ahora también se ve desde Noticias; si no estamos ya
    // en Mercado hay que llevar ahí al usuario, si no el filtro "funciona"
    // pero no se ve nada (el grid queda oculto en la pestaña Noticias).
    pltClub = t || ""; pltPos = ""; pltShown = 40; pltSave();
    if (currentTab !== "plantillas") switchTab("plantillas");
    else if (pltInit) { renderPltControls(); renderPltList(); }
    window.scrollTo(0, 0);
  }

  function syncClubActive() {
    document.querySelectorAll(".merc-club").forEach((x) => {
      const on = x.classList.contains("merc-club-all") ? !teamFilter : (x.title === teamFilter);
      x.classList.toggle("active", !!on);
    });
    document.querySelectorAll("#cxStrip .cx-team").forEach((x) => {
      const on = x.classList.contains("cx-team-all") ? !teamFilter : (x.dataset.team === teamFilter);
      x.classList.toggle("active", !!on);
    });
  }

  document.addEventListener("click", (e) => {
    const cell = e.target.closest ? e.target.closest("#cxStrip .cx-team") : null;
    if (!cell) return;
    const t = cell.dataset.team || "";
    // En Inicio la tira de escudos lleva a la página del club; en Mercado/Noticias sigue filtrando
    if (currentTab === "inicio") { location.href = t ? (clubHref(t) || "/equipos") : "/equipos"; return; }
    setTeam(teamFilter === t ? "" : t);
  });

  function setupTeams() {
    const sel = $("mjTeam");
    if (!sel) return;
    const teams = [...new Set(all.map((p) => p.team).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    teams.forEach((t) => { const o = document.createElement("option"); o.value = t; o.textContent = t; sel.appendChild(o); });
  }

  function setupRange() {
    const min = $("mjMin"), max = $("mjMax");
    if (!min || !max) return;
    const maxV = Math.max(1, ...all.map((p) => Number(p.value) || 0));
    rangeMin = 0; rangeMax = maxV;
    const label = $("mjRangeLabel");
    if (label) label.textContent = money(0) + " € – " + money(maxV) + " €";
    const apply = () => {
      let a = Number(min.value), b = Number(max.value);
      if (a > b) { const t = a; a = b; b = t; }
      rangeMin = Math.round(maxV * a / 100);
      rangeMax = Math.round(maxV * b / 100) || maxV;
      if (label) label.textContent = money(rangeMin) + " € – " + money(rangeMax) + " €";
      shown = 18;
      renderGrid();
    };
    min.addEventListener("input", apply);
    max.addEventListener("input", apply);
  }

  // Menú "☰ Más": pestañas que no entran en la barra principal (Fichajes,
  // Clausulazo jugoso, Analiza tu equipo) viven aquí dentro en vez de obligar
  // a deslizar o poner flechas. Si la pestaña activa es una de las del menú,
  // el botón se pone verde para saber dónde estás sin abrir el desplegable.
  const MORE_TABS = { actualizaciones: "Últimas actualizaciones", clausulazos: "Clausulazo jugoso", rentables: "Jugadores rentables", calendario: "Calendario", comparador: "Comparador", analiza: "Analiza tu equipo", plantillas: "Plantillas (prueba)" };
  function closeMoreMenu() {
    const menu = $("cxMoreMenu"), btn = $("cxMoreBtn");
    if (menu) menu.classList.add("hidden");
    if (btn) btn.setAttribute("aria-expanded", "false");
  }
  function setupMoreMenu() {
    const btn = $("cxMoreBtn"), menu = $("cxMoreMenu");
    if (!btn || !menu) return;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const open = menu.classList.contains("hidden");
      menu.classList.toggle("hidden", !open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("click", (e) => {
      if (!menu.classList.contains("hidden") && !menu.contains(e.target) && e.target !== btn && !btn.contains(e.target)) closeMoreMenu();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMoreMenu(); });
  }
  function updateMoreBtn(name) {
    const btn = $("cxMoreBtn"), label = $("cxMoreLabel");
    if (!btn || !label) return;
    const active = MORE_TABS[name];
    btn.classList.toggle("active", !!active);
    label.textContent = active || "Más";
  }

  let currentTab = "inicio";
  // Para inicio.js: abrir una pestaña o una noticia sin recargar la página
  window.gfGo = (n) => switchTab(n === "mercado" ? "plantillas" : n);
  window.gfOpenNews = (link, title) => { switchTab("noticias"); openNoticiaInline(link, title); };
  function switchTab(name, fromPop) {
    closeNoticiaInline();
    currentTab = name;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
    // Barra de cristal (Inicio, Noticias, Mercado…) y selector Mercado / Jugadores rentables
    const dkTab = name === "rentables" ? "plantillas" : name;
    document.querySelectorAll(".gd [data-tab], .mk-seg [data-tab]").forEach((a) => {
      const on = a.closest(".mk-seg") ? a.dataset.tab === name : a.dataset.tab === dkTab;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    const gdMas = $("gdMas");
    if (gdMas) gdMas.classList.toggle("on", ["calendario", "comparador", "analiza", "actualizaciones", "clausulazos"].indexOf(name) >= 0);
    updateMoreBtn(name);
    closeMoreMenu();
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.add("hidden"));
    const panel = $("tab-" + name);
    if (panel) panel.classList.remove("hidden");
    const ch = $("cxChrome");
    if (ch) {
      ch.classList.toggle("hidden", name !== "mercado" && name !== "noticias");
      // La cinta de "Última hora" (chrome.js) es la primera cosa de la
      // portada: solo se enseña en Inicio.
      ch.classList.toggle("hide-ticker", name !== "inicio");
      // En Noticias no se repiten los escudos ni la franja de jornada
      // (ya están en Inicio).
      ch.classList.toggle("hide-strip", name === "noticias");
      // Los partidos de la jornada solo se ven en Inicio.
      ch.classList.toggle("hide-jornada", name !== "inicio");
    }
    // Cinta y escudos del Inicio nuevo (inicio.js): solo en Inicio
    const itop = $("inicioTop");
    if (itop) itop.hidden = name !== "inicio";
    // La cinta de la portada se recalcula al volver a Inicio (al estar
    // oculta su ancho era 0 y la duración de la animación quedaba corta).
    if (name === "inicio") { try { if (window.__cxTickerSync) window.__cxTickerSync(); } catch (e) {} }
    if (name === "inicio") renderInicioFeatured();
    if (name === "clausulazos") renderClausulas();
    if (name === "actualizaciones") renderActualizaciones();
    if (name === "plantillas") initPlantillas();
    if (name === "rentables") initRentables();
    if (name === "comparador") initComparador();
    if (name === "calendario") initCalendarioDif();
    if (name === "analiza") { fetch(API + "/me", { cache: "no-store" }).then((r) => r.json()).then((d) => { const m = $("anMsg"); if (!(d && d.user) && m && !m.querySelector(".an-login")) anMsgSet(m, "Inicia sesión para analizar tu equipo."); }).catch(() => {}); }
    try { sessionStorage.setItem("merc_tab", name); } catch (e) {}
    try {
      const url = name === "inicio" ? "/fantasy/" : "/fantasy/guiafantasy/" + (name === "plantillas" ? "mercado" : name);
      if (fromPop) history.replaceState({ tab: name }, "", url);
      else history.pushState({ tab: name }, "", url);
    } catch (e) {}
  }

  // Base de cálculo del análisis: toda la temporada (media real de Futmondo por partido jugado) o solo los últimos 5.
  let anBase = "temporada";
  try { const sv = localStorage.getItem("merc_anbase"); if (sv === "ultimos5" || sv === "temporada") anBase = sv; } catch (e) {}
  // Media de la temporada y partidos jugados de un jugador del análisis (dato del mercado de Futmondo).
  function seasonOf(p) {
    if (!p) return null;
    if (p._s !== undefined && (p._s || (all && all.length))) return p._s;
    let r = null;
    try {
      if (p.avg != null && p.matches != null && p.name) r = { avg: Number(p.avg), n: Number(p.matches), id: p.id };
      else if (all && all.length) {
        const tc = teamCanon(p.equipo || "");
        const ro = all.filter((x) => teamCanon(x.team) === tc);
        const nk = stripAccents(String(p.nombre || "").toLowerCase()).replace(/[^a-z0-9 ]/g, "").trim();
        const key = (x) => stripAccents(String(x.name || "").toLowerCase()).replace(/[^a-z0-9 ]/g, "").trim();
        let m = (p.id && ro.find((x) => String(x.id) === String(p.id))) || ro.find((x) => key(x) === nk);
        if (!m && nk) {
          const last = nk.split(" ").pop();
          const c = ro.filter((x) => key(x) === last || key(x).split(" ").pop() === last || nk.indexOf(key(x)) >= 0);
          if (c.length === 1) m = c[0];
        }
        if (m) r = { avg: Number(m.avg), n: Number(m.matches), id: m.id };
      }
    } catch (e) {}
    if (r && !(r.avg > 0 && r.n > 0)) r = null;
    p._s = r;
    return r;
  }
  // Forma: media REAL de los puntos de los últimos partidos que JUGÓ (Futmondo; un 0 = no jugó). Sin pesos inventados.
  function formOf(p) {
    const f = (p.fitness || []).map(Number).filter((x) => !isNaN(x));
    const pl = f.filter((x) => x !== 0); // un 0 = no jugó ("–" en Futmondo)
    const avg = pl.length ? pl.reduce((a, b) => a + b, 0) / pl.length : 0;
    const l2 = f.slice(-2).filter((x) => x !== 0);
    const rec = l2.length ? l2.reduce((a, b) => a + b, 0) / l2.length : avg;
    const ss = anBase === "temporada" ? seasonOf(p) : null;
    const base = ss ? ss.avg : avg;
    return { avg, rec, base, season: ss, trend: l2.length ? rec - base : 0, played: pl.length, len: f.length, avgAll: f.length ? f.reduce((a, b) => a + b, 0) / f.length : 0 };
  }
  function expOf(p) {
    const f = p.fitness || [];
    const played = f.filter((x) => Number(x) !== 0).length;
    const avg = f.length ? f.reduce((a, b) => a + (Number(b) || 0), 0) / f.length : 0;
    const prob = p.prob != null ? p.prob : (String(p.status || "").indexOf("injured") === 0 ? 0 : p.status === "doubt" ? 50 : 60);
    const casa = p.casaFf === true ? 1.08 : p.casaFf === false ? 0.94 : 1;
    const fit = played >= 3 ? 1 : played === 2 ? 0.85 : 0.6;
    return avg * (prob / 100) * casa * fit;
  }

  function buildBest() {
    const box = el("div", "merc-best");
    const cand = all.filter((p) => p.fitness && p.fitness.length >= 3 && p.value > 0);
    if (cand.length < 8) return null;
    const byExp = cand.slice().sort((a, b) => expOf(b) - expOf(a));
    const picked = [], seen = new Set();
    ["portero", "defensa", "centrocampista", "delantero"].forEach((pos) => {
      byExp.filter((p) => p.role === pos).slice(0, 2).forEach((p) => { if (!seen.has(p)) { picked.push(p); seen.add(p); } });
    });
    byExp.forEach((p) => { if (picked.length < 10 && !seen.has(p)) { picked.push(p); seen.add(p); } });
    const top = picked.sort((a, b) => expOf(b) - expOf(a)).slice(0, 10);
    const head = el("div", "merc-besthead");
    head.appendChild(el("span", "mbh-t", "⭐ Mejor fichaje de la jornada"));
    head.appendChild(el("span", "mbh-sub", "por puntos probables"));
    box.appendChild(head);
    const row = el("div", "merc-bestrow");
    row.id = "mercBestRow";
    top.forEach((p) => {
      const c = el("button", "mbc"); c.type = "button";
      const ph = el("div", "mbc-photo");
      const im = el("img", "mbc-img"); im.loading = "lazy"; im.alt = ""; im.src = p.photo || "/img/avatar.svg";
      im.addEventListener("error", () => { if (im.getAttribute("src") !== "/img/avatar.svg") im.src = "/img/avatar.svg"; }, { once: true });
      ph.appendChild(im); // sin anillo de colores: la posición va en su etiqueta (Edu, 07/12)
      const sti = statusInfo(p.status);
      if (sti) ph.appendChild(el("span", "mcard-badge " + sti.cls, sti.label));
      c.appendChild(ph);
      c.appendChild(el("div", "mbc-name", p.name));
      if (p.team) {
        const tr = el("div", "mbc-team");
        if (p.logo) { const lg = el("img", "mbc-crest"); lg.src = p.logo; lg.alt = ""; lg.loading = "lazy"; tr.appendChild(lg); }
        tr.appendChild(el("span", null, p.team));
        clubLink(tr, p.team);
        c.appendChild(tr);
      }
      const rb = roleBadge(p.role), rb2 = roleBadge(p.role2);
      if (rb) c.appendChild(el("span", "mbc-role" + (rb2 ? " multi" : "") + " posb posb-" + posCls(p.role), rb + (rb2 ? "·" + rb2 : "")));
      c.appendChild(el("div", "mbc-exp", "~" + expOf(p).toFixed(1).replace(".", ",") + " pts"));
      if (p.value) c.appendChild(el("div", "mbc-val", money(p.value) + " €"));
      const f = (p.fitness || []).slice(0, 5);
      if (f.length) {
        const lc = el("div", "mbc-last5");
        f.forEach((v) => lc.appendChild(el("span", "ficha-chip pt-" + ptClass(v), String(v))));
        c.appendChild(lc);
      }
      if (p.rivalFf) c.appendChild(el("div", "mbc-rival", (p.casaFf === true ? "🏠 " : p.casaFf === false ? "✈️ " : "") + p.rivalFf));
      c.addEventListener("click", () => openFicha(p)); try { c.dataset.pid = p.id || ""; } catch (e) {}
      row.appendChild(c);
    });
    box.appendChild(row);
    return box;
  }

  function mountScrollBar(scrollEl, barEl) {
    if (!scrollEl || !barEl) return;
    const thumb = barEl.firstElementChild;
    if (!thumb) return;
    function update() {
      const max = scrollEl.scrollWidth - scrollEl.clientWidth;
      if (max <= 4) { barEl.style.display = "none"; return; }
      barEl.style.display = "";
      const trackW = barEl.clientWidth || 1;
      const ratio = scrollEl.clientWidth / scrollEl.scrollWidth;
      const thumbW = Math.max(trackW * ratio, 28);
      const pos = scrollEl.scrollLeft / max;
      thumb.style.width = thumbW + "px";
      thumb.style.transform = "translateX(" + (pos * (trackW - thumbW)) + "px)";
    }
    scrollEl.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    setTimeout(update, 300);
  }

  (function backScroll() {
    let y = 0, k = "scrollBack:" + location.pathname;
    try { history.scrollRestoration = "manual"; y = Number(sessionStorage.getItem(k)) || 0; sessionStorage.removeItem(k); } catch (e) {}
    if (!y || /\/jugador(?:es)?\//.test(location.pathname)) return;
    let n = 0;
    const t = setInterval(() => {
      n++;
      if (document.documentElement.scrollHeight >= y + window.innerHeight - 5) { window.scrollTo(0, y); if (Math.abs(window.scrollY - y) < 4 && n > 3) clearInterval(t); }
      if (n > 40) clearInterval(t);
    }, 150);
  })();
  document.addEventListener("cx:swr", (ev) => { const u = (ev.detail && ev.detail.url) || ""; if (/\/mercado/.test(u) && typeof load === "function") load(); });
  let lastMarketAt = 0;
  async function load() {
    try {
      const res = await fetch(API + "/mercado");
      const d = await res.json();
      if (d.updatedAt && d.updatedAt === lastMarketAt && all.length) { updateTime(d.updatedAt); return; }
      lastMarketAt = d.updatedAt || 0;
      if (Array.isArray(d.players)) all = d.players;
      updateTime(d.updatedAt);
      const _y = window.scrollY;
      renderRachas();
      renderGrid();
      renderEstado();
      try { if (rtbInit) renderRentables(); } catch (e) {}
      try { cmpOnMarket(); } catch (e) {}
      try { ethFill(); } catch (e) {}
      if (all.length && !rangeInit) {
        rangeInit = true;
        setupRange();
      }
      setupClubs();
      try { if (window.scrollY !== _y) window.scrollTo(0, _y); } catch (e) {}
    } catch (e) {}
  }

  function fmtFecha(v) {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" });
  }

  function fmtDia(v) {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
  }

  function fmtHora(v) {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  }

  let myTeam = [];
  let newsMineOnly = false;
  let lastNews = null;
  try { const s = JSON.parse(localStorage.getItem("merc_myteam") || "[]"); if (Array.isArray(s)) myTeam = s; } catch (e) {}
  function updateNewsFilter() {
    const b = $("newsMine");
    if (!b) return;
    if (!myTeam.length) { b.classList.add("hidden"); return; }
    b.classList.remove("hidden");
    b.classList.toggle("active", newsMineOnly);
    b.textContent = "🔎 Solo mis jugadores (" + myTeam.length + ")";
  }
  // ¿Habla este texto de ESE jugador? Nombre completo como palabras enteras. Si el nombre es de una sola
  // palabra ("Romero") o solo se usa el apellido, se exige que no vaya detrás de OTRO nombre de pila
  // ("Isaac Romero" no es "Romero" del Atlético) salvo que la noticia nombre también su club.
  // Nunca por el nombre de pila solo ("Toni Amor" no es "Toni Martínez").
  function newsMentions(text, name, team) {
    const clean = (x) => stripAccents(String(x || "")).replace(/[^a-z0-9 ,;:()]/g, " ");
    const toks = clean(text).replace(/([,;:()])/g, " $1 ").split(/\s+/).filter(Boolean);
    const isP = (w) => w === "," || w === ";" || w === ":" || w === "(" || w === ")";
    const nt = clean(name).replace(/[,;:()]/g, " ").split(/\s+/).filter(Boolean);
    if (!nt.length || !toks.length) return false;
    const PART = { de: 1, del: 1, la: 1, el: 1, y: 1, a: 1, en: 1, con: 1, por: 1, que: 1, sobre: 1, para: 1, e: 1 };
    const words = toks.filter((w) => !isP(w));
    let tk = "";
    if (team) { tk = clean(team).split(/\s+/).filter((w) => w.length >= 4 && !/^(real|club|futbol|deportivo|atletico)$/.test(w))[0] || clean(team).split(/\s+/)[0] || ""; }
    const teamIn = !!tk && words.indexOf(tk) >= 0;
    const find = (seq) => {
      const out = [];
      for (let i = 0; i + seq.length <= toks.length; i++) {
        let ok = true;
        for (let k = 0; k < seq.length; k++) if (toks[i + k] !== seq[k]) { ok = false; break; }
        if (ok) out.push(i);
      }
      return out;
    };
    const prevOk = (i) => { const pv = toks[i - 1]; return !pv || isP(pv) || !!PART[pv]; };
    if (nt.length >= 2) {
      if (find(nt).length) return true;
      const last = nt[nt.length - 1];
      if (last.length < 5 || !teamIn) return false;
      return find([last]).some((i) => prevOk(i) || nt.indexOf(toks[i - 1]) >= 0);
    }
    if (nt[0].length < 4) return false;
    return find(nt).some((i) => prevOk(i) || teamIn);
  }
  function newsMatchMyTeam(x) {
    if (!myTeam.length) return true;
    const t = String(x.title || "") + " " + String(x.lead || "");
    return myTeam.some((n) => newsMentions(t, n, ""));
  }

  function haceTxt(ts) {
    const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (m <= 0) return "ahora mismo";
    if (m < 60) return "hace " + m + " min";
    const h = Math.round(m / 60);
    if (h < 24) return "hace " + h + " h";
    return "hace " + Math.round(h / 24) + " d";
  }

  function waColor(name) {
    const cols = ["#0e7a5f", "#c2410c", "#3f6212", "#be185d", "#4338ca", "#0f766e", "#a16207"];
    let h = 0;
    const s = String(name || "");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return cols[h % cols.length];
  }

  function waBold(s) {
    let t = String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    t = t.replace(/(\d{1,3}(?:\.\d{3})+)(\s?€)?/g, "<b>$1$2</b>");
    t = t.replace(/\b([A-ZÁÉÍÓÚÑ]{3,}(?:\s+[A-ZÁÉÍÓÚÑ]{2,})*)\b/g, "<b>$1</b>");
    return t;
  }

  // Portadas hechas a mano para noticias propias concretas: id de la noticia (edumr.es/n/<id>) -> imagen en /img/n/
  const PORTADAS = { "2b50b6910d": "/img/n/2b50b6910d.jpg", "7a9a8a24b4": "/img/n/7a9a8a24b4.jpg" };
  const portadaDe = (link) => PORTADAS[(String(link || "").match(/\/n\/([a-z0-9]+)$/) || [])[1]] || "";
  function renderNews(d) {
    (d.noticias || []).forEach((x) => { if (x && x.src === "EduMR" && !x.thumb) { const pt = portadaDe(x.link); if (pt) x.thumb = pt; } });
    lastNews = d;
    const upd = $("newsUpdated");
    if (upd) upd.textContent = ""; // sin «actualizado hace…» (decisión de Edu, 14/11/2026)
    renderNoticiasFeed();
    const l = $("newsLocker");
    if (l) {
      l.innerHTML = "";
      l.classList.add("wa-chat");
      const list = (d.locker || []).slice().sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));

      const top = el("div", "wa-top");
      top.appendChild(photoImg("/img/avatar.svg", "wa-top-av"));
      const tt = el("div", "wa-top-txt");
      tt.appendChild(el("b", "", "Actividad de tu liga"));
      tt.appendChild(el("span", "", "Vestuario"));
      top.appendChild(tt);
      l.appendChild(top);

      const body = el("div", "wa-body");
      const pin = el("div", "wa-pin");
      pin.appendChild(el("div", "wa-pin-head", "📌 Mensajes pineados"));
      const pinb = el("div", "wa-pin-txt");
      pinb.innerHTML = "<b>FORMATO de subasta:</b><br>Saco a subasta a JUGADOR 🔸 DINERO 🔸 ⭐⭐⭐<br><br><b>FORMATO de puja</b><br>JUGADOR 🔸 DINERO 🔸 ⭐⭐⭐";
      pin.appendChild(pinb);
      body.appendChild(pin);

      if (!list.length) body.appendChild(el("p", "muted small", "Sin actividad."));
      let lastDay = "";
      list.forEach((x) => {
        const dd = new Date(x.date || 0);
        const dk = isNaN(dd.getTime()) ? "" : dd.toISOString().slice(0, 10);
        if (dk && dk !== lastDay) {
          lastDay = dk;
          body.appendChild(el("div", "wa-day", fmtDia(x.date)));
        }
        const msg = el("div", "wa-msg");
        msg.appendChild(photoImg(x.p || DEFAULT_AVATAR, "wa-avatar"));
        const bub = el("div", "wa-bubble");
        const head = el("div", "wa-head");
        const nm = el("span", "wa-name", x.n || "Liga");
        nm.style.color = waColor(x.n || "Liga");
        head.appendChild(nm);
        head.appendChild(el("span", "wa-time", fmtHora(x.date)));
        bub.appendChild(head);
        const t = el("div", "wa-text");
        t.innerHTML = waBold(x.txt || "");
        bub.appendChild(t);
        msg.appendChild(bub);
        body.appendChild(msg);
      });
      l.appendChild(body);
    }
    renderInicioFeatured();
  }

  // Tipo de noticia de alineación: para que se vea de un vistazo si el once es probable o
  // confirmado (antes solo se deducía leyendo el titular).
  function newsKind(title) {
    const s = stripAccents(String(title || "").toLowerCase());
    if (/alineacion confirmada|once confirmado|onze confirmado/.test(s)) return ["ok", "Once confirmado"];
    if (/posible alineacion|alineacion probable|once probable|posibles onces/.test(s)) return ["prob", "Once probable"];
    return null;
  }
  function newsKindChip(title, cls) {
    const k = newsKind(title);
    if (!k) return null;
    return el("span", "nk " + k[0] + (cls ? " " + cls : ""), k[1]);
  }
  // Etiqueta corta del tipo de noticia, deducida del titular (no inventa nada: clasifica lo que dice).
  function newsTag(title) {
    const s = stripAccents(String(title || "").toLowerCase());
    if (/alineacion confirmada|once confirmado/.test(s)) return ["Once confirmado", "#16a34a"];
    if (/posible alineacion|alineacion probable|once probable|posibles onces/.test(s)) return ["Once probable", "#0ea5e9"];
    if (/lesion|parte medico|rotura|esguince|molestia|baja/.test(s)) return ["Lesión", "#ef4444"];
    if (/sancion|apercibid|tarjeta/.test(s)) return ["Sanción", "#dc2626"];
    if (/convocatoria|convocad|lista de citados/.test(s)) return ["Convocatoria", "#6366f1"];
    if (/rueda de prensa|compareci|declaracion|declaraciones/.test(s)) return ["Rueda de prensa", "#8b5cf6"];
    if (/fichaje|ficha por|renueva|traspaso|clausula|rumor/.test(s)) return ["Fichaje", "#0d9488"];
    return null;
  }
  function hoyMadrid() { return new Date().toLocaleDateString("es-ES", { day: "numeric", month: "numeric", timeZone: "Europe/Madrid" }); }
  function newsWhen(x) {
    const d = String(x.date || "").trim(), t = String(x.time || "").trim();
    if (d && d === hoyMadrid()) return t || "hoy";
    return [d, t].filter(Boolean).join(" · ");
  }
  // Inicio: noticias y últimos cambios en UN solo bloque, en orden de hora (Edu 09/11/2026)
  let inicioFiltro = "todo";
  const OWN_TAG = { cronica: ["Crónica", "#16a34a"], once: ["Once", "#2563eb"], rueda: ["Rueda de prensa", "#7c3aed"], lesion: ["Parte", "#dc2626"], analisis: ["Análisis", "#0891b2"], nota: ["Noticia", "#16a34a"] };
  const EST_TAG = { baja: ["Baja", "#ef4444"], duda: ["Duda", "#eab308"], alta: ["Alta", "#22c55e"] };
  const ownTag = (x) => (x && x.tipo === "articulo" && ["Artículo", "#7c3aed"]) || (x && x.auto === "estado" && EST_TAG[x.veredicto]) || OWN_TAG[(window.EduThumb && window.EduThumb.tipo(x)) || "nota"] || OWN_TAG.nota;
  // Últimos cambios de los últimos días (mercado, partes, onces) con su fecha y hora reales
  function cambiosLista(dias) {
    const out = [];
    const now = new Date();
    ((updData && updData.days) || []).slice(0, dias).forEach((d) => {
      const dn = parseInt(String(d.day || "").replace(/\D+/g, ""), 10);
      if (!dn) return;
      (d.items || []).forEach((x) => {
        const m = String(x.time || "").match(/(\d+):(\d+)/);
        if (!m) return;
        let dt = new Date(now.getFullYear(), now.getMonth(), dn, +m[1], +m[2]);
        if (dt.getTime() > now.getTime() + 36e5) dt = new Date(now.getFullYear(), now.getMonth() - 1, dn, +m[1], +m[2]);
        out.push({ kind: "c", x, ts: dt.getTime() });
      });
    });
    return out;
  }
  function cambiosHoy() {
    const hoy = new Date().getDate();
    return cambiosLista(1).filter((e) => new Date(e.ts).getDate() === hoy);
  }
  function diaTxt(ts) {
    const d = new Date(ts), n = new Date();
    const k = (v) => v.getFullYear() * 400 + v.getMonth() * 32 + v.getDate();
    const ayer = new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1);
    if (k(d) === k(n)) return "Hoy";
    if (k(d) === k(ayer)) return "Ayer";
    const t = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function inicioRow(e, open, big) {
    const x = e.x;
    const row = el("article", "nw-row" + (e.kind === "c" ? " nw-row-c" : ""));
    row.tabIndex = 0;
    row.setAttribute("role", "link");
    let pic;
    if (e.kind === "n") {
      pic = thumbBox(x, "nw-row-pic", big ? "m" : "s");
      row.addEventListener("click", () => open(x));
    } else {
      const srcs = DIARIO_CATS[x.cat] ? [x.photo, x.logo].filter(Boolean) : cambioImgs(x);
      pic = (srcs.length && fichImg(srcs, "nw-row-pic nw-row-pic-c")) || el("div", "nw-row-pic nw-row-pic-c");
      // Fila del diario sin imagen: el icono de su tipo dentro del círculo (nunca un círculo vacío)
      if (!srcs.length && DIARIO_CATS[x.cat]) { const c0 = UP_CATS[x.cat]; pic.classList.add("nw-row-ico"); pic.style.color = c0[1]; pic.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + c0[2] + "</svg>"; }
      const fid = x.pid || x.fid;
      const pfic = fid ? (all || []).find((p) => String(p.id) === String(fid)) : null;
      if (pfic) { try { row.dataset.pid = pfic.id; } catch (e2) {} row.addEventListener("click", () => openFicha(pfic)); }
      else if (DIARIO_CATS[x.cat] && /^\/[a-z]/.test(String(x.href || ""))) row.addEventListener("click", () => { location.href = x.href; });
      else row.addEventListener("click", () => { pendingUpdKey = updKey(x); switchTab("actualizaciones"); let n = 0; const t2 = setInterval(() => { if (focusUpd() || ++n > 12) clearInterval(t2); }, 250); });
    }
    row.addEventListener("keydown", (ev) => { if (ev.key === "Enter") row.click(); });
    if (e.kind === "c" && x.chol && x.chol.logo) {
      // Chollo del día: el escudo del club va pegado a la foto del jugador (esquina inferior derecha)
      const pw = el("span", "nw-pw"); pw.appendChild(pic);
      const cb = el("span", "nw-pw-c"); const ci = el("img"); ci.src = x.chol.logo; ci.alt = x.chol.team || ""; ci.addEventListener("error", () => cb.remove()); cb.appendChild(ci); pw.appendChild(cb);
      row.appendChild(pw);
    } else row.appendChild(pic);
    const b = el("div", "nw-row-b");
    const tl = el("div", "nw-tag");
    if (e.kind === "n") {
      const t2 = ((x.auto === "estado" || x.tipo === "articulo") && ownTag(x)) || newsTag(x.title) || ownTag(x);
      tl.style.setProperty("--tc", t2[1]); tl.appendChild(el("i")); tl.appendChild(el("span", null, t2[0]));
    } else {
      const cc = UP_CATS[x.cat] || UP_CATS.otro;
      tl.style.setProperty("--tc", cc[1]); tl.appendChild(el("i")); tl.appendChild(el("span", null, String(cc[0]).replace("Mercado Futmondo", "Mercado")));
    }
    tl.appendChild(el("span", "nw-time", e.kind === "n" ? (x.time || "") : (x.time || "")));
    b.appendChild(tl);
    b.appendChild(el("div", "nw-row-t", x.title));
    // Chollo del día: sus números en recuadros (media, partidos, valor) y «Repite» solo si ya fue chollo antes
    if (e.kind === "c" && x.chol) {
      // Chollo del día: barras de sus últimos 5 puntos + valor, % de jugar y media (todo de Futmondo / FutbolFantasy)
      const c = x.chol, f = (c.forma || []).slice(-5), mx = Math.max(10, ...f);
      const card = el("div", "chol");
      const bars = el("div", "chol-bars");
      f.forEach((v) => { const col = el("span", "chol-b" + (v >= 8 ? " hi" : v <= 0 ? " lo" : "")); const i = el("i"); i.style.height = Math.max(6, Math.round((v / mx) * 100)) + "%"; col.appendChild(el("b", null, String(v))); { const t = el("span", "chol-t"); t.appendChild(i); col.appendChild(t); } col.appendChild(el("em", "chol-j", "")); bars.appendChild(col); });
      cholJ(bars, c.team, f.length);
      card.appendChild(bars);
      card.appendChild(cholStats(c));
      b.appendChild(card);
      const ft = el("div", "chol-f");
      ft.appendChild(el("span", null, c.team + " · " + c.valor));
      if (x.rep) ft.appendChild(el("span", "nw-rep", "Repite"));
      b.appendChild(ft);
    } else if (e.kind === "c" && Array.isArray(x.chips) && x.chips.length) {
      const ch = el("div", "nw-chips");
      x.chips.forEach(([v, k]) => { const c = el("span", "art-box"); c.appendChild(el("b", null, String(v))); c.appendChild(el("small", null, k)); ch.appendChild(c); });
      if (x.rep) ch.appendChild(el("span", "nw-rep", "Repite"));
      b.appendChild(ch);
    } else if (e.kind === "c") {
      // Registro propio: debajo va el motivo («Molestias en la rodilla · vuelta: …»), no el nombre repetido
      const pl = x.pid ? (x.players || []).slice(0, 1).map((p) => String(p.to || "").split(" · ").slice(1).join(" · ")).join("")
        : (x.players || []).slice(0, 1).map((p) => p.name + (p.from && p.to ? ": " + p.from + " → " + p.to : "")).join(" · ");
      if (pl) b.appendChild(el("div", "nw-sum", pl));
    }
    row.appendChild(b);
    return row;
  }
  // Artículos: cada fila de jugador (.art-pl) y cada gráfica (.art-gr) llevan el id; aquí reciben la foto, el club con su escudo y
  // la misma línea de datos en todos los artículos (media, partidos y valor del momento). Tocar abre la ficha.
  // Cada apartado del artículo (título ## y sus jugadores) va en su propio bloque con color: verde lo que suma (vuelven, fichar, suben),
  // rojo lo que resta (siguen de baja, vender, bajan) y neutro el resto. Así «Pueden volver» y «Siguen de baja» no se confunden.
  function artSecciones(art) {
    if (art.dataset.sec || !art.querySelector(".art-pl, .art-gr, .art-once")) return;
    art.dataset.sec = "1";
    const hs = [...art.querySelectorAll(":scope > h3.nw-h")];
    hs.forEach((h) => {
      const t = h.textContent.toLowerCase();
      const tono = /once/.test(t) ? "once" : /apercibid/.test(t) ? "am" : /siguen de baja|baja larga|vender|pierden|bajan|mala racha|crisis|decepci|le cambian|sancionados|apercibidos|dif[ií]cil/.test(t) ? "ko" : /volver|vuelven|disponibles|fichar|subid|subiendo|suben|chollo|en racha|mejor|recambio|f[aá]cil/.test(t) ? "ok" : "nt";
      const sec = el("section", "art-sec art-sec-" + tono);
      h.parentNode.insertBefore(sec, h);
      let n = h;
      while (n && !(n !== h && n.matches && n.matches("h3.nw-h"))) { const sig = n.nextSibling; sec.appendChild(n); n = sig; }
      const k = sec.querySelector(".art-once") ? 0 : sec.querySelectorAll(".art-pl, .art-gr").length;
      if (k) { const c = el("span", "art-sec-n", String(k)); h.appendChild(c); }
    });
  }
  // Once en el campo: cada hueco (.art-op con su id) recibe foto, nombre corto y media. Tocar abre la ficha.
  // Onces recomendados: se pintan con la misma plantilla que «Analiza tu once» (campo con foto, nombre, % de jugar y banquillo vacío)
  function wireArtOnce(art) {
    const boxes = [...art.querySelectorAll(".art-once[data-form]")];
    if (!boxes.length) return;
    const POS = ["Portero", "Defensa", "Mediocampista", "Delantero"];
    const TT = { caro: ["Once <b>caro</b>", "Sin límite de precio"], equilibrado: ["Once <b>equilibrado</b>", "Hasta 15 M por jugador"], lowcost: ["Once <b>low cost</b>", "Hasta 6 M por jugador"], ideal: ["Once <b>ideal</b>", "Puntos de Futmondo en la jornada"] };
    const pon = () => boxes.forEach((box) => {
      if (box.dataset.ok) return;
      // En el HTML las filas van de delanteros a portero: se da la vuelta para tener portero, defensas, medios, delanteros
      const ids = [...box.querySelectorAll(".art-once-l")].reverse().flatMap((r) => [...r.querySelectorAll(".art-op[data-pid]")].map((o) => o.dataset.pid));
      const ps = ids.map((id) => (all || []).find((q) => String(q.id) === id));
      const estDe = {}; box.querySelectorAll(".art-op[data-e]").forEach((o) => { estDe[o.dataset.pid] = o.dataset.e; });
      const ptsTxt = (id) => (estDe[id] ? String(estDe[id]).replace(".", ",") + " pts" : "");
      if (ps.length !== 11 || ps.some((p) => !p) || !window.EduAlineacion) return;
      const fm = box.dataset.form.split("-").map(Number);
      const posDe = (i) => (i === 0 ? 0 : i <= fm[0] ? 1 : i <= fm[0] + fm[1] ? 2 : 3);
      const k = (String(box.className).match(/art-once-([a-z]+)/) || [])[1] || "";
      const t = TT[k] || ["Once", ""];
      const side = { starters: ps.map((p, i) => ({ name: p.name, full: p.name, pos: POS[posDe(i)], photo: p.photo || "", probE: k === "ideal" ? null : eWeb(p.id, p.prob), prob: k === "ideal" || p.prob == null ? null : Math.round(p.prob), note: ptsTxt(String(p.id)) || ("Media " + (Math.round(p.avg * 10) / 10).toFixed(1).replace(".", ",")) })), bench: [] };
      const card = window.EduAlineacion.card(side, t[1], "/img/avatar.svg", "", ps, "probable", [], { pool: ps, title: t[0], noAuto: true, noCrest: true });
      card.querySelectorAll("a.pl").forEach((a) => a.addEventListener("click", (ev) => {
        const m = (a.getAttribute("href") || "").match(/\/jugador\/([^/]+)/);
        const pl = m && ps.find((x) => String(x.id) === decodeURIComponent(m[1]));
        if (pl) { ev.preventDefault(); openFicha(pl); }
      }));
      // Sin pie verde; el tope, la formación, el total y la media van en cuatro recuadros (Edu, 17/11)
      const ft = card.querySelector(".al-foot"); if (ft) ft.remove();
      const pr = box.previousElementSibling, mt = pr && /^(.*?) · (\d-\d-\d) · total (.+?) · media del once (.+?)(?: · (puntos estimados|puntos en la jornada) (.+))?$/.exec(pr.textContent.trim());
      if (mt) {
        const tope = (/(\d+) M/.exec(mt[1]) || [])[1];
        const st = el("div", "once-st");
        const cajas = mt[6] ? [[mt[2], "Formación"], [mt[3], "Total"], [mt[4], "Media"], [mt[6], mt[5] === "puntos en la jornada" ? "Puntos" : "Puntos estimados", 1]] : [[tope ? tope + " M" : "Sin límite", "Tope por jugador"], [mt[2], "Formación"], [mt[3], "Total"], [mt[4], "Media"]];
        cajas.forEach(([v, kk, hl]) => { const c = el("div", "once-c" + (hl ? " once-c-pts" : "")); c.appendChild(el("b", null, v)); c.appendChild(el("small", null, kk)); st.appendChild(c); });
        pr.replaceWith(st);
      }
      // Escudo pequeño del club en una esquina de la foto
      card.querySelectorAll("a.pl").forEach((a) => {
        const m = (a.getAttribute("href") || "").match(/\/jugador\/([^/]+)/), pl = m && ps.find((x) => String(x.id) === decodeURIComponent(m[1])), ph = a.querySelector(".pl-ph");
        if (pl && pl.logo && ph) { const cr = el("img", "pl-cr"); cr.alt = ""; cr.src = pl.logo; cr.addEventListener("error", () => cr.remove()); ph.appendChild(cr); }
      });
      box.dataset.ok = "1";
      box.replaceWith(card);
    });
    const listo = all && all.length ? Promise.resolve() : load();
    // Los % E (nuestro) y F (FutbolFantasy) como en el resto de la web; si /analitica falla, solo F
    listo.then(() => cargarProbE().catch(() => null)).then(pon, pon).catch(() => {});
  }
  // Cifra de la derecha como número («23», «+712k», «−2,2 M», «0,95»). Texto («Baja», «A una») = null.
  function artNum(s) {
    const m = String(s || "").replace(/\s/g, "").match(/^([+−-]?)(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(k|M)?/);
    if (!m) return null;
    let v = Number(m[2].replace(/\./g, "") + (m[3] ? "." + m[3] : ""));
    if (m[4] === "k") v *= 1e3; else if (m[4] === "M") v *= 1e6;
    return m[1] && m[1] !== "+" ? -v : v;
  }
  // En cada apartado con cifras: puesto (1, 2, 3…) y barra con la cifra frente a la mayor del apartado (Edu, 07/12/2026: «más visual»)
  function artRanking(art) {
    const grupos = art.querySelector(".art-sec") ? [...art.querySelectorAll(".art-sec")] : [art];
    grupos.forEach((g) => {
      const rows = [...g.querySelectorAll(".art-pl")].filter((r) => !r.dataset.rk);
      const vs = rows.map((r) => artNum((r.querySelector(".art-pl-v > b") || {}).textContent));
      const num = rows.length >= 2 && vs.every((v) => v != null);
      const mx = num ? Math.max(...vs.map(Math.abs)) : 0;
      rows.forEach((r, i) => {
        r.dataset.rk = num ? String(i + 1) : "-";
        if (num && i === 0) r.classList.add("apc-top");
        if (num && mx > 0) {
          const bar = el("span", "apc-bar"), fill = el("i");
          fill.style.width = Math.max(4, Math.round((Math.abs(vs[i]) / mx) * 100)) + "%";
          bar.appendChild(fill); r.appendChild(bar);
        }
        if (num) r.prepend(el("span", "apc-rk", String(i + 1)));
      });
    });
  }
  function wireArtPlayers(art) {
    try { artSecciones(art); } catch (e) {}
    try { artRanking(art); } catch (e) {}
    try { wireArtOnce(art); } catch (e) {}
    const rows = [...art.querySelectorAll(".art-pl[data-pid], .art-gr[data-pid]")];
    if (!rows.length) return;
    const millones = (v) => (v / 1e6).toFixed(1).replace(".", ",") + " M";
    let maxV = 1;
    const pon = () => { maxV = Math.max(1, ...rows.map((r) => { const q = (all || []).find((x) => String(x.id) === r.dataset.pid); return q ? Number(q.value) || 0 : 0; })); rows.forEach((r) => {
      if (r.dataset.ok) return;
      const p = (all || []).find((q) => String(q.id) === r.dataset.pid);
      if (!p) return;
      r.dataset.ok = "1";
      const im = el("img", "art-pl-f"); im.alt = ""; im.loading = "lazy"; im.src = p.fotoG || p.photo || p.logo || "";
      im.addEventListener("error", () => { if (p.logo && im.src !== p.logo) { im.src = p.logo; im.classList.add("crest"); } else im.remove(); });
      const club = el("span", "art-pl-c");
      if (p.logo) { const cr = el("img"); cr.alt = ""; cr.loading = "lazy"; cr.src = p.logo; cr.addEventListener("error", () => cr.remove()); club.appendChild(cr); }
      club.appendChild(el("span", null, shortRival(p.team)));
      const dat = el("span", "art-pl-d");
      // Un recuadro por dato: media, partidos y valor (Edu, 16/11/2026)
      [[Number(p.avg) ? String(Math.round(p.avg * 10) / 10).replace(".", ",") : "—", "Media"], [p.matches || 0, "Partidos"], [millones(p.value || 0), "Valor"]].forEach(([v, k]) => { const c = el("span", "art-box"); c.appendChild(el("b", null, String(v))); c.appendChild(el("small", null, k)); dat.appendChild(c); });
      if (r.classList.contains("art-gr")) {
        const h = r.querySelector(".art-gr-h"), nm = h.querySelector("b");
        const izq = el("span", "art-gr-n"); h.insertBefore(izq, nm); izq.appendChild(im); const tx = el("span", "art-pl-t"); tx.appendChild(nm); tx.appendChild(club); izq.appendChild(tx);
        r.appendChild(dat);
      } else {
        // Tarjeta (07/12/2026): foto con el anillo de su posición y el escudo en la esquina, club + posición,
        // cifra grande en una pastilla del color del apartado y media · partidos · valor en una tira
        r.classList.add("apc");
        const ph = el("span", "apc-ph");
        ph.appendChild(im); // sin anillo de colores: la posición va en su etiqueta (Edu, 07/12)
        if (p.logo) { const cb = el("img", "apc-cr"); cb.alt = ""; cb.loading = "lazy"; cb.src = p.logo; cb.addEventListener("error", () => cb.remove()); ph.appendChild(cb); }
        r.insertBefore(ph, r.querySelector(".art-pl-t"));
        const pc = roleBadge(p.role);
        if (pc && POSCOL_BY_CODE[pc]) { const tg = el("i", "apc-pos", pc); tg.style.background = POSCOL_BY_CODE[pc]; club.appendChild(tg); }
        const img0 = club.querySelector("img"); if (img0) img0.remove(); // el escudo ya va en la foto
        const t = r.querySelector(".art-pl-t"), nt = t.querySelector(".art-pl-nt");
        t.insertBefore(club, nt || null);
        // Media y valor (Edu, 07/12: sin partidos). El valor con una barra frente al más caro del artículo.
        const st = el("span", "apc-st");
        const cm = el("span"); cm.appendChild(el("b", null, Number(p.avg) ? String(Math.round(p.avg * 10) / 10).replace(".", ",") : "—")); cm.appendChild(el("small", null, "Media")); if (!/media/i.test(((r.querySelector(".art-pl-v small") || {}).textContent) || "")) st.appendChild(cm); // nunca la media dos veces
        const cv = el("span", "apc-val"); cv.appendChild(el("b", null, millones(p.value || 0)));
        const tr = el("i"), fl = el("u"); fl.style.width = Math.max(4, Math.round(((p.value || 0) / maxV) * 100)) + "%"; tr.appendChild(fl); cv.appendChild(tr);
        st.appendChild(cv);
        r.appendChild(st);
      }
      r.classList.add("club-link"); r.setAttribute("role", "link"); r.tabIndex = 0;
      r.addEventListener("click", () => openFicha(p));
    }); };
    if (all && all.length) pon(); else load().then(pon).catch(() => {});
  }
  function leadCard(x, open, conResumen) {
    const lead = el("article", "nw-lead");
    lead.tabIndex = 0;
    lead.setAttribute("role", "link");
    lead.addEventListener("click", () => open(x));
    lead.addEventListener("keydown", (ev) => { if (ev.key === "Enter") open(x); });
    lead.appendChild(thumbBox(x, "nw-lead-pic", "m"));
    const lb = el("div", "nw-lead-b");
    const tg = ((x.auto === "estado" || x.tipo === "articulo") && ownTag(x)) || newsTag(x.title) || ownTag(x);
    const line = el("div", "nw-tag");
    line.style.setProperty("--tc", tg[1]); line.appendChild(el("i")); line.appendChild(el("span", null, tg[0]));
    lb.appendChild(line);
    lb.appendChild(el("div", "nw-lead-t", x.title));
    if (conResumen && x.lead) lb.appendChild(el("div", "nw-sum", x.lead));
    lb.appendChild(el("div", "nw-meta", newsWhen(x)));
    lead.appendChild(lb);
    return lead;
  }
  // Pestaña Noticias: noticias propias y última hora (cambios) en UN solo flujo, por hora
  let feedFiltro = "todo", feedLimit = 30;
  function renderNoticiasFeed() {
    const box = $("newsAnuncios");
    if (!box || !lastNews) return;
    box.classList.remove("news-grid");
    box.innerHTML = "";
    const wrap = el("div", "nw nw-feed");
    const open = (x) => openNoticiaInline(x.link, x.title);
    let list = lastNews.noticias || [];
    if (newsMineOnly && myTeam.length) list = list.filter(newsMatchMyTeam);
    const noticias = list.map((x) => ({ kind: "n", x, ts: Number(x.ts) || 0 }));
    // En Noticias los cambios de estado no se repiten: ya tienen su noticia. Aquí solo entran los de mercado.
    const cambios = cambiosLista(3).filter((e) => !(e.x && (e.x.pid || DIARIO_CATS[e.x.cat])));
    const hero = noticias[0] || null;
    if (hero) wrap.appendChild(leadCard(hero.x, open, true));
    let rows = noticias.concat(cambios);
    if (hero) rows = rows.filter((e) => e !== hero);
    rows.sort((a, b) => b.ts - a.ts);
    const total = rows.length;
    rows = rows.slice(0, feedLimit);
    if (!hero && !rows.length) wrap.appendChild(el("p", "nw-empty", "Sin novedades por ahora."));
    let lastDia = "";
    let ul = null;
    rows.forEach((e) => {
      const dt = e.ts ? diaTxt(e.ts) : "";
      if (dt && dt !== lastDia) { lastDia = dt; wrap.appendChild(el("div", "nw-day", dt)); ul = el("div", "nw-list"); wrap.appendChild(ul); }
      if (!ul) { ul = el("div", "nw-list"); wrap.appendChild(ul); }
      ul.appendChild(inicioRow(e, open));
    });
    if (total > feedLimit) {
      const more = el("button", "nw-more", "Ver más");
      more.type = "button";
      more.addEventListener("click", () => { feedLimit += 30; renderNoticiasFeed(); });
      wrap.appendChild(more);
    }
    box.appendChild(wrap);
    if (!updData || !updData.days) loadInicioCambios();
  }
  // Chollo del día: bloque propio con el mismo estilo que «Jugadores rentables»: foto con anillo de posición, nombre, escudo, posición y valor.
  function cholloBlock(x, open) {
    const c = x.chol, pl = (all || []).find((q) => String(q.id) === String(x.fid || x.pid));
    const box = el("div", "chb");
    const head = el("div", "nw-head"); head.appendChild(el("h2", "nw-h nw-h-s", "Chollo del día")); head.appendChild(el("span", "chb-t", x.time || "")); box.appendChild(head);
    const card = el("button", "chb-card"); card.type = "button";
    if (pl) card.addEventListener("click", () => openFicha(pl));
    const ph = el("span", "rtb-ph"), inn = el("span", "rtb-in");
    if (x.photo) { const im = el("img"); im.src = x.photo; im.alt = ""; im.addEventListener("error", () => im.remove()); inn.appendChild(im); }
    ph.appendChild(inn); posRingCls(ph, c.role, c.role2); card.appendChild(ph);
    const body = el("span", "chb-body");
    const l1 = el("span", "rtb-l1");
    l1.appendChild(el("span", "rtb-name", x.title));
    if (c.logo) { const lg = el("img", "rtb-crest"); lg.src = c.logo; lg.alt = ""; l1.appendChild(lg); }
    const rb = roleBadge(c.role), rb2 = roleBadge(c.role2);
    if (rb) l1.appendChild(el("span", "rtb-pos", rb + (rb2 ? "/" + rb2 : "")));
    if (x.rep) l1.appendChild(el("span", "nw-rep", "Repite"));
    body.appendChild(l1);
    const l2 = el("span", "rtb-l2");
    l2.appendChild(el("b", "chb-val", c.valor));
    const k = (v) => (v > 0 ? "+" : "−") + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toFixed(1).replace(".", ",") + "M" : Math.round(Math.abs(v) / 1e3) + "k");
    [[pl ? pl.chg1 : c.chg1, "hoy"], [pl ? pl.chg7 : c.chg7, "7 días"]].forEach(([v, t]) => { v = Number(v) || 0; if (!v) return; const sp = el("span", v > 0 ? "rtb-up" : "rtb-dn", k(v)); sp.appendChild(el("small", "rtb-when", " " + t)); l2.appendChild(sp); });
    body.appendChild(l2);
    card.appendChild(body);
    box.appendChild(card);
    // Forma: sus últimos 5 puntos con su jornada (solo si se conoce de verdad) y, a la derecha, media y % de jugar
    const f = (c.forma || []).slice(-5), mx = Math.max(10, ...f);
    const g = el("div", "chol");
    const bars = el("div", "chol-bars");
    f.forEach((v, i) => {
      const col = el("span", "chol-b" + (v >= 8 ? " hi" : v <= 0 ? " lo" : "")); const b = el("i"); b.style.height = Math.max(6, Math.round((v / mx) * 100)) + "%";
      col.appendChild(el("b", null, String(v))); { const t = el("span", "chol-t"); t.appendChild(b); col.appendChild(t); }
      col.appendChild(el("em", "chol-j", ""));
      bars.appendChild(col);
    });
    cholJ(bars, c.team, f.length);
    g.appendChild(bars);
    g.appendChild(cholStats(c));
    box.appendChild(g);
    return box;
  }
  // Media y probabilidad de jugar: Media en una pastilla y la probabilidad con una barra horizontal (verde ≥ 80, ámbar ≥ 50, roja si menos)
  function cholStats(c) {
    const st = el("div", "chol-s");
    const m = el("div", "chol-m"); m.appendChild(el("small", null, "Media")); m.appendChild(el("b", null, String(c.media))); st.appendChild(m);
    if (c.prob) {
      const pr = Math.max(0, Math.min(100, Number(c.prob) || 0));
      const q = el("div", "chol-p"), h = el("div", "chol-ph");
      h.appendChild(el("small", null, "Prob. jugar")); h.appendChild(el("b", null, pr + " %")); q.appendChild(h);
      const tr = el("div", "chol-pt"), fl = el("i", pr >= 80 ? "ok" : pr >= 50 ? "mid" : "low"); fl.style.width = pr + "%"; tr.appendChild(fl); q.appendChild(tr);
      st.appendChild(q);
    }
    return st;
  }
  // Jornada bajo cada barra del chollo (la más reciente a la derecha). Se rellena cuando llegan las jornadas jugadas; si no se conocen, queda vacía.
  function cholJ(bars, team, n) {
    const pon = () => { bars.querySelectorAll(".chol-j").forEach((em, i) => { let jn = 0; try { jn = jLab(team, n, n - 1 - i); } catch (e) {} em.textContent = jn ? "J" + jn : ""; }); };
    pon();
    try { ensurePlayedJ(); } catch (e) {}
    let t = 0; const iv = setInterval(() => { if (playedJ || ++t > 20) { clearInterval(iv); pon(); } }, 400);
  }
  function renderInicioFeatured() {
    const box = $("inicioFeatured");
    if (!box) return;
    const list = (lastNews && lastNews.noticias) || [];
    if (!lastNews) { box.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i></div>'; return; }
    box.innerHTML = "";
    const open = (x) => { switchTab("noticias"); openNoticiaInline(x.link, x.title); };
    const wrap = el("div", "nw nw-home");
    const sec = (titulo, destino) => {
      const head = el("div", "nw-head");
      head.appendChild(el("h2", "nw-h nw-h-s", titulo));
      const all = el("button", "nw-all", "Ver todas");
      all.type = "button";
      all.addEventListener("click", () => switchTab(destino));
      head.appendChild(all);
      return head;
    };
    // 1) Tres noticias, en pequeño
    wrap.appendChild(sec("Noticias", "noticias"));
    const tres = list.slice(0, 3).map((x) => ({ kind: "n", x, ts: Number(x.ts) || 0 }));
    if (tres.length) {
      const ul = el("div", "nw-list");
      tres.forEach((e, i) => { const r = inicioRow(e, open, i === 0); if (i === 0) r.classList.add("nw-big"); ul.appendChild(r); });
      wrap.appendChild(ul);
    } else wrap.appendChild(el("p", "nw-empty", "Sin noticias por ahora."));
    // 2) Chollo del día: bloque propio, separado de «Últimos cambios»
    const cholE = cambiosLista(2).filter((e) => e.x && e.x.cat === "chollo" && e.x.chol).sort((a, b) => b.ts - a.ts)[0];
    if (cholE) wrap.appendChild(cholloBlock(cholE.x, open));
    // 3) Últimos cambios, justo debajo: avatar pequeño y resumen
    wrap.appendChild(sec("Últimos cambios", "actualizaciones"));
    // Lo que ya es noticia no se repite aquí: quedan el mercado y los cambios menores (apercibidos, suplentes)
    const conNoticia = new Set(list.map((x) => String(x.pid || "")).filter(Boolean));
    const cambios = cambiosLista(2).filter((e) => !(e.x && e.x.cat === "chollo")).filter((e) => !(e.x && e.x.pid && e.x.cat !== "mercado" && conNoticia.has(String(e.x.pid)))).sort((a, b) => b.ts - a.ts).slice(0, 5);
    if (cambios.length) {
      const ul = el("div", "nw-list");
      // Del mercado solo la última actualización (una fila), con las 5 que más suben y las 5 que más bajan debajo
      let mkHecho = false;
      cambios.forEach((e) => {
        const esMk = e.x && e.x.cat === "mercado";
        if (esMk && mkHecho) return;
        ul.appendChild(inicioRow(e, open));
        if (esMk) { mkHecho = true; const t5 = top5Mercado(); if (t5) ul.appendChild(t5); }
      });
      wrap.appendChild(ul);
    } else wrap.appendChild(el("p", "nw-empty", updData ? "Sin cambios ahora mismo." : "Cargando…"));
    // 4) Líderes de LaLiga (se actualiza solo con cada jornada)
    const lb = lideresBlock();
    if (lb) wrap.appendChild(lb);
    box.appendChild(wrap);
    if (!updData || !updData.days) loadInicioCambios();
    if (!ldData && !ldBusy) loadLideres();
  }
  // Las 5 mayores subidas y las 5 mayores bajadas de la última actualización de Futmondo (campo `change` del mercado, dato real).
  function top5Mercado() {
    const ps = (all || []).filter((p) => p && p.name && Number(p.change));
    if (!ps.length) return null;
    const up = ps.filter((p) => p.change > 0).sort((a, b) => b.change - a.change).slice(0, 5), dn = ps.filter((p) => p.change < 0).sort((a, b) => a.change - b.change).slice(0, 5);
    if (!up.length && !dn.length) return null;
    const box = el("div", "t5");
    const col = (titulo, lista, cls) => {
      const c = el("div", "t5-col " + cls);
      c.appendChild(el("div", "t5-k", titulo));
      lista.forEach((p) => {
        const r = el("button", "t5-r"); r.type = "button";
        r.appendChild(el("span", "t5-n", p.name));
        r.appendChild(el("b", "t5-v", (p.change > 0 ? "+" : "−") + formatDots(Math.abs(p.change))));
        r.addEventListener("click", (ev) => { ev.stopPropagation(); openFicha(p); });
        c.appendChild(r);
      });
      if (!lista.length) c.appendChild(el("div", "t5-e", "—"));
      box.appendChild(c);
    };
    col("Suben más", up, "up"); col("Bajan más", dn, "dn");
    return box;
  }
  // Líderes de LaLiga: goles, penaltis marcados, amarillas y faltas por partido (FotMob). Sin dato no se pinta nada.
  let ldData = null, ldBusy = false, ldAmOpen = false;
  // Mismo club (tabla única de clubes) y nombre compatible: todas las palabras del nombre de Futmondo están en el de FotMob.
  // Solo vale si sale UN jugador; si no, no se enlaza ni se enseña nada (nunca a ojo).
  const ldFold = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  const ldClub = (t) => { try { return (window.EduTeams && window.EduTeams.canon(t)) || ""; } catch (e) { return ""; } };
  function jugadorDeFotmob(nombre, club) {
    const ut = ldFold(nombre), ck = ldClub(club);
    if (!ut.length || !ck) return null;
    const h = (all || []).filter((p) => p.id && ldClub(p.team) === ck && (() => { const t = ldFold(p.name); return t.length && t.every((w) => ut.indexOf(w) >= 0); })());
    return h.length === 1 ? h[0] : null;
  }
  // Quién sustituye a quién (cambios reales de cada partido, ruta /sustituciones). Se carga una vez.
  let subsData = null, subsBusy = false;
  function cargarSubs(cb) {
    if (subsData) { cb && cb(); return; }
    if (subsBusy) return;
    subsBusy = true;
    fetch(API + "/sustituciones").then((r) => r.json()).then((d) => { if (d && Array.isArray(d.jugadores)) { subsData = d.jugadores; decorarSubs(); cb && cb(); } }).catch(() => {}).finally(() => { subsBusy = false; });
  }
  // Busca al jugador por nombre (todas las palabras del nombre corto dentro del de FotMob) y, si se sabe, por club. Solo si sale UNO.
  function cambioDe(nombre, club) {
    if (!subsData) return null;
    const ut = ldFold(nombre), ck = club ? ldClub(club) : "";
    if (!ut.length) return null;
    const h = subsData.filter((x) => (!ck || ldClub(x.team) === ck) && ut.every((w) => ldFold(x.n).indexOf(w) >= 0));
    return h.length === 1 ? h[0] : null;
  }
  // En el once probable: a la derecha del jugador, quién le suele sustituir (solo si casi siempre es el mismo)
  function decorarSubs() {
    if (!subsData) return;
    document.querySelectorAll(".alin-pl[data-subn]:not([data-subok])").forEach((pl) => {
      pl.dataset.subok = "1";
      const c = cambioDe(pl.dataset.subn, pl.dataset.subc || "");
      if (!c || !c.rev) return;
      const b = el("div", "alin-sub");
      b.appendChild(el("i", null, "⇄"));
      b.appendChild(el("span", null, String(c.rev.n).split(" ").slice(-1)[0]));
      b.title = "Le cambian en " + c.sale + " de " + c.tit + " partidos (minuto " + c.min + " de media). Suele entrar " + c.rev.n + " (" + c.rev.k + " veces).";
      pl.appendChild(b);
    });
  }
  // Amarillas de un jugador del mercado (LaLiga, temporada en curso, FotMob). null si no se puede saber con seguridad.
  function amarillasDe(p) {
    if (!ldData || !Array.isArray(ldData.tarjetas) || !p) return null;
    const pt = ldFold(p.name), ck = ldClub(p.team);
    if (!pt.length || !ck) return null;
    const h = ldData.tarjetas.filter((x) => ldClub(x.team) === ck && pt.every((w) => ldFold(x.n).indexOf(w) >= 0));
    return h.length === 1 ? h[0].v : null;
  }
  async function loadLideres() {
    ldBusy = true;
    try { const d = await (await fetch(API + "/lideres")).json(); if (d && Array.isArray(d.goles) && d.goles.length) { ldData = d; paintInicioCambios(); } } catch (e) {}
    ldBusy = false;
  }
  function lideresBlock() {
    if (!ldData) return null;
    const box = el("section", "ld");
    const head = el("div", "nw-head"); head.appendChild(el("h2", "nw-h nw-h-s", "Líderes de LaLiga")); box.appendChild(head);
    const grid = el("div", "ld-grid");
    const num = (v) => String(v).replace(".", ",");
    const escudo = (tid) => { const im = el("img", "ld-cr"); im.alt = ""; im.loading = "lazy"; im.src = "https://images.fotmob.com/image_resources/logo/teamlogo/" + tid + ".png"; im.addEventListener("error", () => im.remove()); return im; };
    const card = (titulo, lista, unidad) => {
      if (!lista || !lista.length) return;
      const c = el("div", "ld-card");
      c.appendChild(el("div", "ld-k", titulo));
      lista.forEach((p, i) => {
        const r = el("div", "ld-r" + (i === 0 ? " top" : ""));
        if (p.tid) r.appendChild(escudo(p.tid));
        r.appendChild(el("span", "ld-n", p.n));
        r.appendChild(el("b", "ld-v", num(p.v)));
        clubLink(r, p.team);
        c.appendChild(r);
      });
      if (unidad) c.appendChild(el("div", "ld-u", unidad));
      grid.appendChild(c);
    };
    card("Goles", ldData.goles.slice(0, 3));
    card("Penaltis marcados", (ldData.penaltis || []).slice(0, 3));
    // Amarillas: los que están a una de la sanción (4, 9…). Se ven 6 y «Ver los N» abre el resto en el sitio.
    const am = ldData.amarillas || [];
    if (am.length) {
      const c = el("div", "ld-card ld-wide");
      c.appendChild(el("div", "ld-k", "A una amarilla de sanción · " + am.length));
      const lst = el("div", "ld-am"); c.appendChild(lst);
      const pinta = (todos) => {
        lst.innerHTML = "";
        (todos ? am : am.slice(0, 6)).forEach((p) => {
          const r = el("div", "ld-r");
          if (p.tid) r.appendChild(escudo(p.tid));
          r.appendChild(el("span", "ld-n", p.n));
          r.appendChild(el("b", "ld-v", num(p.v)));
          const pf = jugadorDeFotmob(p.n, p.team);
          if (pf) { r.classList.add("club-link"); r.setAttribute("role", "link"); r.addEventListener("click", () => openFicha(pf)); }
          lst.appendChild(r);
        });
      };
      pinta(ldAmOpen);
      if (am.length > 6) {
        const bt = el("button", "ld-more", ldAmOpen ? "Ver menos" : "Ver los " + am.length); bt.type = "button";
        bt.addEventListener("click", () => { ldAmOpen = !ldAmOpen; pinta(ldAmOpen); bt.textContent = ldAmOpen ? "Ver menos" : "Ver los " + am.length; });
        c.appendChild(bt);
      }
      grid.appendChild(c);
    }
    if (!grid.children.length) return null;
    box.appendChild(grid);
    return box;
  }

  // Si hay un partido en juego, la pieza principal pasa a "Sigue el partido en directo" con la foto
  // de un jugador del equipo que va ganando. Todo sale de /jornada y del mercado real.
  async function paintLiveHero(lead) {
    try {
      const jr = await (await fetch(API + "/jornada")).json();
      const m = ((jr && jr.matches) || []).find((x) => x.live && x.live.state === "live");
      if (!m || !lead.isConnected) return;
      const sc = String(m.live.score || "").match(/(\d+)\s*-\s*(\d+)/);
      const gh = sc ? Number(sc[1]) : null, ga = sc ? Number(sc[2]) : null;
      const team = gh != null && gh !== ga ? (gh > ga ? m.home : m.away) : (Math.random() < 0.5 ? m.home : m.away);
      const cands = (all || []).filter((p) => p.photo && teamCanon(p.team) === teamCanon(team)).sort((a, b) => (Number(b.points) || 0) - (Number(a.points) || 0)).slice(0, 8);
      const pick = cands.length ? cands[Math.floor(Math.random() * cands.length)] : null;
      const im = lead.querySelector("img");
      if (im && pick) { im.src = pick.photo; im.addEventListener("error", () => { im.src = NEWS_IMG; }, { once: true }); }
      const tag = lead.querySelector(".nw-tag");
      if (tag) { tag.innerHTML = ""; tag.style.setProperty("--tc", "#ef4444"); tag.appendChild(el("i")); tag.appendChild(el("span", null, "En directo")); }
      const ti = lead.querySelector(".nw-lead-t"); if (ti) ti.textContent = "Sigue el partido en directo";
      const me = lead.querySelector(".nw-meta"); if (me) me.textContent = (m.home + " " + (m.live.score || "") + " " + m.away).trim() + (m.live.minute ? " · " + m.live.minute : "");
      const nh = lead.cloneNode(true);
      nh.addEventListener("click", () => { location.href = "/fantasy/guiafantasy/directo/" + matchSlug(m.home, m.away) + (jr.jornada ? "?j=" + encodeURIComponent(jr.jornada) : ""); });
      lead.replaceWith(nh);
    } catch (e) {}
  }

  // "Últimos cambios": línea de tiempo compacta (punto de color + qué + hora)
  // Imágenes (del mercado de Futmondo) para una fila de "Últimos cambios": solo si hay pareja segura
  function cambioImgs(x) {
    const fold = (v) => stripAccents(String(v || "").toLowerCase()).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
    const title = " " + fold(x.title) + " ";
    let crest = "";
    // Primero palabra completa; si no, por inicio de palabra («Deportivo» lleva el alias «depor»)
    for (const modo of [0, 1]) {
      const seen = new Set();
      for (const p of (all || [])) {
        if (!p.team || !p.logo || seen.has(p.team)) continue;
        seen.add(p.team);
        const words = window.EduTeams ? window.EduTeams.alias(p.team) : [fold(p.team)];
        if (words.some((w) => { w = fold(w); return w && (modo === 0 ? title.indexOf(" " + w + " ") >= 0 : w.length >= 5 && title.indexOf(" " + w) >= 0); })) { crest = p.logo; break; }
      }
      if (crest) break;
    }
    const pl0 = (x.players && x.players[0]) || {};
    let mk = null;
    try { mk = (pl0.name && playerByFullName(pl0.name)) || null; } catch (e) {}
    if (!mk && !/alineaci/.test(title)) { try { mk = playerByFullName(x.title); } catch (e) {} }
    // Títulos tipo «Rueda está ahora tocado…»: solo el apellido. Se usa solo si UN único jugador del mercado lo lleva.
    if (!mk && !/alineaci/.test(title)) {
      try {
        const sujeto = fold(String(x.title || "").split(/\s+(?:est[aá]|queda|pasa|es|vuelve|regresa|se|ya|sigue|entra|sale)(?=\s|$)/i)[0]).split(" ").filter(Boolean);
        if (sujeto.length && sujeto.length <= 3) {
          // Una inicial suelta («L. Sucic») vale como principio de una palabra del nombre («Luka»)
          const hit = (all || []).filter((p) => p.id && p.photo && sujeto.every((w) => { const ws = fold(p.name).split(" "); return w.length === 1 ? ws.some((x) => x.charAt(0) === w) : ws.indexOf(w) >= 0; }));
          if (hit.length === 1) mk = hit[0];
        }
      } catch (e) {}
    }
    const out = [];
    if (/alineaci/.test(title) && crest) out.push(crest);
    if (mk) { if (mk.photo) out.push(mk.photo); if (mk.logo) out.push(mk.logo); }
    if (crest) out.push(crest);
    if (!out.length) { const cl = clubLogo(pl0.to || pl0.from || "", ""); if (cl) out.push(cl); }
    return out;
  }
  function paintInicioCambios() { if (lastNews) { if ($("inicioFeatured")) renderInicioFeatured(); renderNoticiasFeed(); } }
  async function loadInicioCambios() {
    try {
      const d = await (await fetch(API + "/ultimos-cambios")).json();
      if (d && d.days && d.days.length) { updData = d; paintInicioCambios(); }
    } catch (e) { console.error("LIC", e && e.stack); }
  }
  document.addEventListener("cx:swr", (ev) => { const u = (ev.detail && ev.detail.url) || ""; if (/\/ultimos-cambios/.test(u)) loadInicioCambios(); });

  let newsTry = 0;
  async function loadNoticias() {
    let okN = false;
    try {
      const d = await (await fetch(API + "/noticias")).json();
      okN = !!(d && d.noticias && d.noticias.length);
      renderNews(d);
    } catch (e) {}
    if (!okN && newsTry < 4) { newsTry++; setTimeout(loadNoticias, 3000 * newsTry); } else if (okN) newsTry = 0;
    updateNewsFilter();
    const b = $("newsMine");
    if (b && !b.dataset.wired) {
      b.dataset.wired = "1";
      b.addEventListener("click", () => { newsMineOnly = !newsMineOnly; updateNewsFilter(); if (lastNews) renderNews(lastNews); });
    }
  }

  function lockScroll(on) {
    try {
      const root = document.documentElement, b = document.body;
      if (on) { root.classList.add("no-scroll"); b.classList.add("no-scroll"); }
      else { root.classList.remove("no-scroll"); b.classList.remove("no-scroll"); }
    } catch (e) {}
  }
  function showModal(node) {
    const body = $("fichaBody");
    if (!body) return;
    body.innerHTML = "";
    body.appendChild(node);
    const ov = $("fichaOverlay");
    if (ov) ov.classList.remove("hidden");
    lockScroll(true);
  }
  function closeModal() {
    const ov = $("fichaOverlay");
    if (ov) ov.classList.add("hidden");
    lockScroll(false);
    try { if (history.state && history.state.ficha) history.back(); } catch (e) {}
  }

  function openNoticia(url, title) {
    const w = el("div");
    w.appendChild(el("div", "cx-sk"));
    showModal(w);
    fetch(API + "/noticia?u=" + encodeURIComponent(url || ""))
      .then((r) => r.json())
      .then((d) => {
        const c = el("div");
        c.appendChild(el("h2", "ficha-name", title || d.title || ""));
        if (d.lead) c.appendChild(el("p", "art-lead", d.lead));
        if (d.html) {
          const art = el("div", "art-body");
          art.innerHTML = d.html; wireCvBtns(art); try { wireStatsLinks(art); } catch (e) {} try { wireArtPlayers(art); } catch (e) {}
          c.appendChild(art);
        } else {
          c.appendChild(el("p", "muted small", "No pude extraer el texto de esta noticia."));
        }
        showModal(c);
      })
      .catch(() => {
        const c = el("div");
        c.appendChild(el("h2", "ficha-name", title || ""));
        c.appendChild(el("p", "muted small", "No se pudo cargar la noticia."));
        showModal(c);
      });
  }

  const NEWS_PFX = "https://www.futbolfantasy.com/laliga/noticias/";
  // Noticias de FutbolFantasy (slug tal cual), de Comuniate ("cm-<id>-<slug>") y de Jornada Perfecta ("jp-<slug>")
  const newsSlug = (link) => {
    link = String(link || "");
    if (link.indexOf(NEWS_PFX) === 0) return link.slice(NEWS_PFX.length).replace(/[?#].*$/, "").replace(/\/+$/, "");
    let m = link.match(/^https:\/\/www\.comuniate\.com\/noticias\/(\d+)\/([a-z0-9-]+)\/?$/); if (m) return "cm-" + m[1] + "-" + m[2];
    m = link.match(/^https:\/\/www\.jornadaperfecta\.com\/blog\/([a-z0-9-]+)\/?$/); if (m) return "jp-" + m[1];
    m = link.match(/^https:\/\/edumr\.es\/n\/([a-z0-9]+)$/); if (m) return "ed-" + m[1]; // noticia propia
    return "";
  };
  const slugToUrl = (sl) => {
    sl = String(sl || "");
    let m = sl.match(/^cm-(\d+)-([a-z0-9-]+)$/); if (m) return "https://www.comuniate.com/noticias/" + m[1] + "/" + m[2];
    m = sl.match(/^jp-([a-z0-9-]+)$/); if (m) return "https://www.jornadaperfecta.com/blog/" + m[1] + "/";
    m = sl.match(/^ed-([a-z0-9]+)$/); if (m) return "https://edumr.es/n/" + m[1];
    return NEWS_PFX + sl;
  };
  const newsHref = (link) => { const sl = newsSlug(link); return sl ? "/fantasy/guiafantasy/noticias/" + sl : "/fantasy/guiafantasy/noticias"; };
  // Foto de cada noticia: el parte médico lleva SU banner y las que no traen foto, el banner de noticias (antes salía un balón gris)
  const NEWS_IMG = "/img/noticia-ultima-hora.jpg?v=2", NEWS_MINI = "/img/noticia-ultima-hora-mini.jpg?v=2", PARTE_MINI = "/img/parte-medico-mini.jpg?v=2", PARTE_IMG = "/img/parte-medico.jpg?v=2";
  const isParteMedico = (title) => /parte\s+m[eé]dico/i.test(String(title || ""));
  const isCm = (x) => /comuniate\.com/i.test(String((x && x.link) || "")) && !isParteMedico(x && x.title); // imágenes de Comuniate: se recorta abajo, donde va su logo (Edu 02/11)
  const squareImg = (u) => (u === NEWS_IMG ? NEWS_MINI : u === PARTE_IMG ? PARTE_MINI : u); // versión cuadrada de nuestras dos imágenes para las miniaturas
  const newsFallbackImg = (title) => (isParteMedico(title) ? PARTE_IMG : NEWS_IMG);
  // Noticias propias: miniatura = foto del primer jugador citado (mercado de Futmondo) o, si no, escudo del club
  const ownImg = (x) => {
    try {
      const pl = (x.players || []).map((n) => playerByFullName(n)).find((p) => p && p.photo);
      if (pl) return pl.photo;
      const lg = x.club ? clubLogo(x.club, "") : "";
      if (lg) return lg;
    } catch (e) {}
    return "";
  };
  // Miniatura propia (DOM, animada): foto del jugador + escudo del club (mercado de Futmondo)
  const ethFor = (x, mini) => {
    // Artículo: portada propia (sin foto de ningún jugador), con su palabra y su color
    if (x && x.tipo === "articulo" && window.EduThumb && window.EduThumb.articulo) return window.EduThumb.articulo(x, mini);
    let photo = "", crest = "", photoG = "";
    try {
      // Solo el jugador del que habla el titular (nunca otro citado al final del texto)
      const fold = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3);
      const tt = fold(x.title);
      const enTit = (nom) => fold(nom).some((w) => tt.indexOf(w) >= 0);
      const fpid = x.pid || x.fp; // fp = primer jugador de un artículo (su foto hace de portada)
      let pl = fpid ? (all || []).find((p) => String(p.id) === String(fpid)) || null : null;
      if (!pl) pl = (x.players || []).map((n) => typeof n === "string" ? n : (n && n.name)).filter(enTit).map((n) => playerByFullName(n)).find((p) => p && p.photo);
      if (!pl && (x.players || []).some((n) => enTit(typeof n === "string" ? n : (n && n.name))) && all && all.length && x.club) {
        const cc = teamCanon(x.club);
        pl = all.find((p) => p.photo && teamCanon(p.team) === cc && fold(p.name).some((w) => tt.indexOf(w) >= 0)) || null;
      }
      if (pl) { photo = pl.photo; crest = pl.logo || ""; photoG = pl.fotoG || ""; }
      if (!crest && x.club) crest = clubLogo(x.club, "") || "";
    } catch (e) {}
    let n;
    if (mini) {
      // Icono pequeño limpio: solo la cara del jugador (o el escudo), sin texto ni logos dentro
      n = el("div", "eth-mini" + (photo ? "" : " eth-mini-c"));
      const src = photoG || photo || crest;
      if (src) { const im = el("img"); im.alt = ""; im.loading = "lazy"; im.src = src; im.addEventListener("error", () => { if (photo && im.src === photoG) { im.src = photo; return; } if (crest && im.src !== crest) { im.src = crest; n.classList.add("eth-mini-c"); } else im.remove(); }); n.appendChild(im); }
    } else n = window.EduThumb.el(x, { photo, photoG, crest, club: x.club || "", color: x.club ? clubColor(x.club) : "" });
    if (!photo && !crest && !(all && all.length)) ethPend.push([n, x, mini]); // aún sin mercado: se rellena al llegar, sin mover nada
    return n;
  };
  const ethPend = [];
  const ethFill = () => { while (ethPend.length) { const [n, x, mini] = ethPend.shift(); if (n.isConnected) { const m = ethFor(x, mini); n.replaceWith(m); } } };
  const usaEth = (x) => !!(x && x.src === "EduMR" && !x.thumb && window.EduThumb && window.EduThumb.el);
  // Caja de miniatura: la foto del vídeo si la hay; si no, la nuestra
  // Portada de ChatGPT: tamaño justo para cada sitio (s = cuadrada centrada en el jugador, m = mediana), sin perder calidad
  const esPortada = (u) => /\/api\/laquiniela\/portada\//.test(String(u || ""));
  const portadaSz = (u, sz) => u;
  const thumbBox = (x, cls, sz) => {
    const b = el("div", cls);
    if (sz === "s" && x && x.src === "EduMR" && window.EduThumb && window.EduThumb.el) b.appendChild(ethFor(x, true));
    else if (usaEth(x)) b.appendChild(ethFor(x, false));
    else { const im = el("img"); im.alt = ""; im.loading = "lazy"; if (esPortada(x.thumb)) im.className = "pt-img"; im.src = portadaSz(newsImgOf(x), sz); im.addEventListener("error", () => { im.src = newsFallbackImg(x.title); }, { once: true }); b.appendChild(im); }
    return b;
  };
  const newsImgOf = (x) => {
    if (x && x.src === "EduMR" && x.thumb) return x.thumb;
    if (x && x.src === "EduMR" && window.EduThumb) return window.EduThumb.url(x);
    return isParteMedico(x && x.title) ? PARTE_IMG : (x && x.thumb) || (x && x.src === "EduMR" && ownImg(x)) || NEWS_IMG;
  };
  const baseTitle = document.title;
  let newsPushed = false;
  // Jugadores de los que habla la noticia (solo los que existen en el mercado; coincidencia por nombre o apellido único)
  async function newsPlayersBlock(box, text) {
    if (!all || !all.length) { try { await load(); } catch (e) {} }
    if (!all || !all.length || !document.body.contains(box)) return;
    if (box.querySelector(".art-once, .al, .art-pts")) return; // onces y puntos de partido ya son todo jugadores: sin «Jugadores de la noticia»
    const fold = (x) => String(x == null ? "" : x).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const T = fold(text);
    const keyOf = (w) => fold(w).toLowerCase();
    const cnt = {};
    all.forEach((p) => { const seen = {}; String(p.name || "").split(/\s+/).forEach((w) => { const k = keyOf(w); if (k.length >= 5 && !seen[k]) { seen[k] = 1; cnt[k] = (cnt[k] || 0) + 1; } }); });
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const found = [];
    all.forEach((p) => {
      const nm = fold(p.name || "").trim(); if (!nm) return;
      const toks = nm.split(/\s+/);
      let hits = 0, first = -1;
      const tryRe = (src) => { const m = new RegExp("(^|[^A-Za-z])" + esc(src) + "(?![A-Za-z])", "i").exec(T); if (m) { hits += (T.split(new RegExp("(?:^|[^A-Za-z])" + esc(src) + "(?![A-Za-z])", "i")).length - 1); const at = m.index + m[1].length; if (first < 0 || at < first) first = at; } return !!m; };
      if (toks.length > 1 && tryRe(nm)) { /* nombre completo */ }
      else {
        const last = toks[toks.length - 1];
        if (last.length >= 5 && cnt[keyOf(last)] === 1) tryRe(last);
        else if (toks.length === 1 && nm.length >= 5 && cnt[keyOf(nm)] === 1) tryRe(nm);
      }
      if (hits > 0) found.push({ p, hits, first });
    });
    if (!found.length) return;
    found.sort((a, b) => b.hits - a.hits || a.first - b.first);
    const sec = el("section", "news-players");
    sec.appendChild(el("h3", "news-players-h", "Jugadores de la noticia"));
    const row = el("div", "news-players-row");
    found.slice(0, 8).forEach((f) => {
      const p = f.p;
      const c = el("button", "np-card"); c.type = "button";
      const ph = el("span", "np-ph"); ph.appendChild(photoImg(p.photo, "np-img")); c.appendChild(ph);
      const tx = el("span", "np-tx"); tx.appendChild(el("b", null, p.name)); tx.appendChild(el("small", null, p.team || "")); c.appendChild(tx);
      c.appendChild(el("span", "np-go", "›"));
      c.addEventListener("click", () => openFicha(p)); try { c.dataset.pid = p.id || ""; } catch (e) {}
      row.appendChild(c);
    });
    sec.appendChild(row);
    box.appendChild(sec);
  }
  function openNoticiaInline(url, title, fromPop) {
    const box = $("noticiaView");
    if (!box) return;
    const sl = newsSlug(url);
    if (sl && !fromPop) { try { history.pushState({ tab: "noticias", news: sl }, "", newsHref(url)); newsPushed = true; } catch (e) {} }
    const list = $("newsAnuncios");
    const h3 = document.querySelector("#tab-noticias .estado-title");
    box.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i></div>';
    box.classList.remove("hidden");
    if (list) list.classList.add("hidden");
    if (h3) h3.classList.add("hidden");
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) {}
    fetch(API + "/noticia?u=" + encodeURIComponent(url || ""))
      .then((r) => r.json())
      .then((d) => renderNoticiaInline(d, title, url))
      .catch(() => renderNoticiaInline({}, title, url));
  }
  function renderNoticiaInline(d, title, url) {
    const box = $("noticiaView");
    if (!box) return;
    box.innerHTML = "";
    const back = el("button", "bk");
    back.innerHTML = "<svg class=\"gi\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M15 5l-7 7 7 7\"/></svg><span class=\"bk-t\">Noticias</span>"; back.setAttribute("aria-label", "Volver a noticias");
    back.type = "button";
    back.addEventListener("click", () => {
      if (newsPushed && history.state && history.state.news) { newsPushed = false; history.back(); return; }
      closeNoticiaInline();
      try { history.replaceState({ tab: "noticias" }, "", "/fantasy/guiafantasy/noticias"); } catch (e) {}
    });
    const bar = el("div", "news-bar");
    bar.appendChild(back);
    box.appendChild(bar);
    if (d && d.removed) { box.appendChild(el("h2", "ficha-name", title || "")); box.appendChild(el("p", "muted small", "Esta noticia ya no está disponible.")); return; }
    if (d && d.extinguida) { box.appendChild(el("h2", "ficha-name", title || d.title || "")); box.appendChild(el("p", "muted small", "Esta noticia ya no está vigente.")); return; }
    if (d && d.external) {
      // Noticia de otra fuente (Comuniate / Jornada Perfecta): titular, foto y resumen; el texto completo se lee en su web
      box.appendChild(el("h2", "ficha-name", title || d.title || ""));
      try { if (title || d.title) document.title = (title || d.title) + " · EduMR"; } catch (e) {}
      { const im = new Image(); im.src = isParteMedico(title || d.title) ? PARTE_IMG : (d.image || NEWS_IMG); im.alt = ""; im.className = "art-img"; const cmImg = d.src === "Comuniate" && !isParteMedico(title || d.title); im.style.cssText = cmImg ? "" : "width:100%;border-radius:12px;margin:8px 0"; im.addEventListener("error", () => { im.src = newsFallbackImg(title || d.title); }, { once: true }); if (cmImg) { const w = el("div", "cm-detail"); w.appendChild(im); box.appendChild(w); } else box.appendChild(im); }
      if (d.lead) box.appendChild(el("p", "art-lead", d.lead));
      try { newsPlayersBlock(box, (d.title || title || "") + " . " + (d.lead || "")); } catch (e) {}
      return;
    }
    box.appendChild(el("h2", "ficha-name", title || d.title || ""));
    if (d.src === "EduMR") {
      if (!d.image) d.image = portadaDe(url);
      const bn = el("div", "art-banner" + (/\/portada\//.test(String(d.image || "")) ? " art-portada" : ""));
      if (d.image) { const im = el("img"); im.alt = ""; im.src = portadaSz(d.image, "m"); bn.appendChild(im); }
      else if (window.EduThumb && window.EduThumb.el) bn.appendChild(ethFor({ title: d.title || title, lead: d.lead, club: d.club, players: d.players, src: "EduMR", auto: d.auto, veredicto: d.veredicto, plazo: d.plazo, pid: d.pid, fp: d.fp, tipo: d.tipo }));
      if (d.auto === "estado") bn.classList.add("art-banner-st");
      box.appendChild(bn);
    }
    try { if (title || d.title) document.title = (title || d.title) + " · EduMR"; } catch (e) {}
    const shareUrl = location.origin + newsHref(url);
    // Compartir: botón redondo con icono, a la derecha de la barra
    const sh = el("button", "news-share"); sh.type = "button"; sh.setAttribute("aria-label", "Compartir noticia");
    const SH_I = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>';
    const SH_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    sh.innerHTML = SH_I;
    sh.addEventListener("click", async () => {
      try { if (navigator.share) { await navigator.share({ title: title || d.title || "", url: shareUrl }); return; } } catch (e) { return; }
      try { await navigator.clipboard.writeText(shareUrl); sh.innerHTML = SH_OK + "<span>Enlace copiado</span>"; sh.classList.add("ok"); setTimeout(() => { sh.innerHTML = SH_I; sh.classList.remove("ok"); }, 2000); } catch (e) {}
    });
    bar.appendChild(sh);
    if (d.lead) box.appendChild(el("p", "art-lead", d.lead));
    if (d.auto === "estado" && d.date) {
      const by = el("div", "nw-by");
      by.appendChild(el("b", null, "Guía Fantasy"));
      try { by.appendChild(el("span", null, new Date(d.date).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))); } catch (e) {}
      box.appendChild(by);
    }
    if (d.html) {
      const art = el("div", "art-body");
      art.innerHTML = d.html; wireCvBtns(art); try { wireStatsLinks(art); } catch (e) {} try { wireArtPlayers(art); } catch (e) {}
      // Ficha del jugador: foto, estado, club y sus números de Futmondo del momento. Toca para abrir su página.
      if (d.ficha) {
        const f = d.ficha, EST = { baja: "Baja", duda: "Duda", alta: "Disponible" };
        const card = el("div", "nw-ficha nw-v-" + (EST[d.veredicto] ? d.veredicto : "duda"));
        const top = el("div", "nw-ficha-top club-link"); top.setAttribute("role", "link");
        const pf = (all || []).find((q) => String(q.id) === String(f.id));
        if (pf) { try { top.dataset.pid = pf.id; } catch (e) {} top.addEventListener("click", () => openFicha(pf)); }
        const ph = el("span", "nw-ficha-ph");
        const im = el("img"); im.alt = ""; im.loading = "lazy"; im.src = f.fotoG || f.photo || f.logo || "";
        im.addEventListener("error", () => { if (f.photo && im.src !== f.photo) im.src = f.photo; else if (f.logo && im.src !== f.logo) { im.src = f.logo; im.classList.add("c"); } else im.remove(); });
        ph.appendChild(im); top.appendChild(ph);
        const tx = el("span", "nw-ficha-tx");
        const l1 = el("span", "nw-ficha-l1"); l1.appendChild(el("b", null, f.name)); l1.appendChild(el("i", "nw-ficha-tag", EST[d.veredicto] || "")); tx.appendChild(l1);
        const l2 = el("span", "nw-ficha-l2"); if (f.logo) { const cr = el("img"); cr.alt = ""; cr.src = f.logo; cr.loading = "lazy"; l2.appendChild(cr); }
        l2.appendChild(document.createTextNode([f.team, { portero: "Portero", defensa: "Defensa", centrocampista: "Centrocampista", delantero: "Delantero" }[f.role] || ""].filter(Boolean).join(" · ")));
        tx.appendChild(l2); top.appendChild(tx);
        if (pf) top.appendChild(el("span", "nw-ficha-go", "›"));
        card.appendChild(top);
        // Qué pinta en su equipo, de un vistazo: su papel, sus últimos partidos uno a uno y su puesto entre los de su línea
        const pa = Array.isArray(d.partidos) ? d.partidos : [];
        if (pa.length >= 3) {
          const tit = pa.filter((x) => x.cat === "c" || x.cat === "s").length, sup = pa.filter((x) => x.cat === "b").length, tot = pa.length;
          const rol = tit / tot >= 0.75 ? ["Titular fijo", "g"] : tit / tot >= 0.5 ? ["Titular habitual", "g"] : tit / tot >= 0.25 ? ["Entra en la rotación", "a"] : (tit + sup) / tot >= 0.4 ? ["Suplente habitual", "a"] : ["Apenas juega", "r"];
          const rl = el("div", "nw-rol nw-rol-" + rol[1]);
          rl.appendChild(el("b", null, rol[0]));
          rl.appendChild(el("span", null, "Últimos " + tot + " partidos: " + tit + " de titular, " + sup + " desde el banquillo y " + (tot - tit - sup) + " sin jugar."));
          card.appendChild(rl);
          const tl = el("div", "nw-tl");
          pa.forEach((x) => {
            const k = x.cat === "c" || x.cat === "s" ? "t" : x.cat === "b" ? "s" : "n";
            const c = el("div", "nw-tl-c nw-tl-" + k + (k === "n" && x.les ? " nw-tl-l" : ""));
            c.appendChild(el("small", null, "J" + x.j));
            c.appendChild(el("b", null, k === "n" ? "–" : x.pts == null ? "·" : String(x.pts)));
            c.title = "Jornada " + x.j + ": " + (k === "t" ? "titular" : k === "s" ? "suplente" : x.les ? "no jugó, lesionado (" + x.les + ")" : "no jugó") + (k !== "n" && x.min ? ", " + x.min + " min" : "") + (k !== "n" && x.pts != null ? ", " + x.pts + " puntos" : "");
            tl.appendChild(c);
          });
          card.appendChild(tl);
          const lg = el("div", "nw-tl-ley");
          [["t", "Titular"], ["s", "Suplente"], ["n", "No jugó"]].concat(pa.some((x) => x.les) ? [["l", "Lesionado"]] : []).forEach((q) => { const i = el("span"); i.appendChild(el("i", "nw-tl-" + q[0])); i.appendChild(document.createTextNode(q[1])); lg.appendChild(i); });
          lg.appendChild(el("span", "nw-tl-ley-n", "El número son sus puntos"));
          card.appendChild(lg);
        }
        const g = el("div", "nw-datos");
        const dato = (k, v, sub, pct) => {
          const r = el("div", "nw-dato"); r.appendChild(el("span", "nw-dato-k", k));
          const vv = el("span", "nw-dato-v"); vv.appendChild(el("b", null, v)); if (sub) vv.appendChild(el("small", null, sub)); r.appendChild(vv);
          if (pct != null) { const bar = el("span", "nw-dato-bar"); const fi = el("i"); fi.style.width = Math.max(4, Math.min(100, pct)) + "%"; bar.appendChild(fi); r.appendChild(bar); }
          g.appendChild(r);
        };
        dato("Puntos", String(f.puntos), "", null); // sin el puesto entre los de su línea: a Edu no le interesa (20/11/2026)
        dato("Media por partido", f.partidos ? String(Number(f.media).toFixed(1)).replace(".", ",") : "—", f.partidos ? "en " + f.partidos + (f.partidos === 1 ? " partido" : " partidos") : "sin jugar");
        dato("Valor", eqMoney(f.valor), ""); // sin la subida o bajada del día: eso no es parte de la noticia
        card.appendChild(g);
        art.prepend(card);
      }
      // Más bajas y dudas de su equipo
      if (d.bajasEquipo && d.bajasEquipo.length && d.ficha) {
        const sec = el("div", "nw-mas");
        sec.appendChild(el("h3", "nw-h", "Más bajas y dudas del " + d.ficha.team));
        const NOM = { lesionado: "Baja", sancionado: "Sanción", duda: "Duda" };
        d.bajasEquipo.forEach((q) => {
          const r = el("div", "nw-mas-row club-link"); r.setAttribute("role", "link");
          const pq = (all || []).find((z) => String(z.id) === String(q.id));
          if (pq) { try { r.dataset.pid = pq.id; } catch (e) {} r.addEventListener("click", () => openFicha(pq)); }
          const im = el("img"); im.alt = ""; im.loading = "lazy"; im.src = q.photo || ""; im.addEventListener("error", () => im.remove(), { once: true }); r.appendChild(im);
          const t = el("span", "nw-mas-tx"); t.appendChild(el("b", null, q.name)); if (q.info) t.appendChild(el("small", null, q.info)); r.appendChild(t);
          r.appendChild(el("i", "nw-mas-tag " + (q.est === "duda" ? "d" : "b"), NOM[q.est] || ""));
          sec.appendChild(r);
        });
        art.appendChild(sec);
      }
      box.appendChild(art);
      try { newsPlayersBlock(box, (d.title || title || "") + " . " + (d.lead || "") + " . " + (art.textContent || "")); } catch (e) {}
    } else {
      box.appendChild(el("p", "muted small", "No pude extraer el texto de esta noticia."));
    }
  }
  function closeNoticiaInline() {
    const box = $("noticiaView");
    if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
    const list = $("newsAnuncios");
    if (list) list.classList.remove("hidden");
    const h3 = document.querySelector("#tab-noticias .estado-title");
    if (h3) h3.classList.remove("hidden");
    try { document.title = baseTitle; } catch (e) {}
  }

  // Al poner el dedo sobre un jugador se pide ya su ficha: cuando la página cambia, el dato suele estar guardado.
  const fichaWarm = {};
  function warmFicha(id) {
    id = String(id || "");
    if (!id || fichaWarm[id]) return;
    fichaWarm[id] = 1;
    try { fetch(API + "/jugador?id=" + encodeURIComponent(id) + "&fast=1").catch(() => {}); } catch (e) {}
  }
  document.addEventListener("pointerdown", (ev) => {
    try {
      const t = ev.target && ev.target.closest ? ev.target.closest("[data-pid], a[href^='/jugador/']") : null;
      if (!t) return;
      const m = (t.getAttribute("href") || "").match(/^\/jugador\/([^/]+)/);
      warmFicha(t.getAttribute("data-pid") || (m && decodeURIComponent(m[1])));
    } catch (e) {}
  }, { passive: true, capture: true });
  function openFicha(p) {
    if (p && p.id) { try { sessionStorage.setItem("scrollBack:" + location.pathname, String(window.scrollY || 0)); } catch (e) {} location.href = "/jugador/" + encodeURIComponent(p.id) + "/" + nameSlug(p.name); return; }
    const w = el("div");
    w.appendChild(el("div", "cx-sk"));
    showModal(w);
    try { history.pushState({ tab: currentTab, ficha: 1 }, "", location.href); } catch (e) {}
    fetch(API + "/jugador?id=" + encodeURIComponent(p.id || ""))
      .then((r) => r.json())
      .then((d) => showModal(renderFicha(d, p)))
      .catch(() => { const c = el("div"); c.appendChild(el("p", "muted small", "No se pudo cargar la ficha.")); showModal(c); });
  }
  window.addEventListener("popstate", () => {
    const ov = $("fichaOverlay"); if (ov) ov.classList.add("hidden");
    lockScroll(false);
    const st = history.state;
    if (st && st.news) {
      const keep = location.pathname;
      if (currentTab !== "noticias") switchTab("noticias", true);
      try { history.replaceState(st, "", keep); } catch (e) {}
      openNoticiaInline(slugToUrl(st.news), "", true);
      return;
    }
    if (st && st.tab === "noticias" && currentTab === "noticias") { closeNoticiaInline(); return; }
    if (st && st.tab && !st.ficha && st.tab !== currentTab) switchTab(st.tab, true);
  });

  function ptClass(p) { p = Number(p) || 0; return p < 0 ? "lo" : p < 6 ? "mid" : "hi"; }
  const whenShort = (v) => { if (!v) return ""; try { return new Date(v).toLocaleString("es-ES", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }); } catch (e) { return ""; } };
  function shortRival(s) { return String(s || "").trim(); }

  function renderParticipacion(par, status) {
    const box = el("div", "dash");
    const card = el("div", "dash-card");
    card.appendChild(el("div", "dash-kicker", "Participación"));
    card.appendChild(el("h3", "dash-title", "Minutos y titularidades"));
    const legend = el("div", "dash-legend");
    const lg = (cls, txt) => { const s = el("span", "dash-lg"); s.appendChild(el("i", "dot " + cls)); s.appendChild(el("span", null, txt)); return s; };
    legend.appendChild(lg("blue", "90' Completos"));
    legend.appendChild(lg("green", "Titular sustituido"));
    legend.appendChild(lg("yellow", "Desde banquillo"));
    legend.appendChild(el("span", "dash-media", "— Media: " + (Number(par.avgMin) || 0).toFixed(1).replace(".", ",") + "'"));
    card.appendChild(legend);
    const chart = el("div", "dash-chart");
    const yax = el("div", "dash-yaxis");
    ["90", "60", "30", "0"].forEach((v) => yax.appendChild(el("span", null, v)));
    chart.appendChild(yax);
    const byR = {}; (par.byJornada || []).forEach((x) => { byR[x.r] = x; });
    const n = Number(par.jornada) || 0;
    const avg = el("div", "dash-avg");
    avg.style.bottom = Math.min(100, ((Number(par.avgMin) || 0) / 90) * 100) + "%";
    chart.appendChild(avg);
    const bars = el("div", "dash-bars");
    for (let j = 1; j <= n; j++) {
      const c = byR[j];
      const col = el("div", "dash-col");
      const bw = el("div", "dash-barwrap");
      if (c && c.cat && c.cat !== "none") {
        const b = el("div", "dash-bar " + c.cat);
        b.style.height = Math.max(6, Math.min(100, ((Number(c.mins) || 0) / 90) * 100)) + "%";
        const det = c.cat === "completo" ? "Titular · 90'" : c.cat === "sustituido" ? "Titular · cambio " + c.mins + "'" : "Desde banquillo · " + c.mins + "'";
        b.title = "J" + j + " · " + det;
        b.appendChild(el("span", "dash-min", (Number(c.mins) || 0) + "'"));
        bw.appendChild(b);
      } else {
        bw.appendChild(el("div", "dash-bar none"));
      }
      col.appendChild(bw);
      col.appendChild(el("span", "dash-x", "J" + j));
      bars.appendChild(col);
    }
    chart.appendChild(bars);
    card.appendChild(chart);
    // Resumen con datos reales: cuántas veces juega los 90', cuántas lo cambian y sobre qué minuto, y cuántas entra desde el banquillo.
    const bjn = (par.byJornada || []).filter((x) => x && x.cat && x.cat !== "none");
    if (bjn.length) {
      const comp = bjn.filter((x) => x.cat === "completo").length;
      const cam = bjn.filter((x) => x.cat === "sustituido" && !x.red);
      const ban = bjn.filter((x) => x.cat === "banquillo");
      const tit = bjn.length - ban.length;
      const bits = [];
      if (tit) bits.push("Titular " + tit + " de " + bjn.length + ": 90' en " + comp + (cam.length ? ", cambiado " + cam.length + (cam.length === 1 ? " vez" : " veces") + " (sale sobre el " + Math.round(cam.reduce((a, x) => a + (Number(x.mins) || 0), 0) / cam.length) + "')" : ""));
      if (ban.length) bits.push("Desde el banquillo " + ban.length + (ban.length === 1 ? " vez" : " veces") + " (juega " + Math.round(ban.reduce((a, x) => a + (Number(x.mins) || 0), 0) / ban.length) + "' de media)");
      card.appendChild(el("div", "dash-note", bits.join(" · ")));
    }
    box.appendChild(card);

    box.appendChild(el("div", "dash-sect", "Estadísticas de interés"));
    const one = el("div", "dash-one");
    const ocell = (lab, big, sub, pct, cls) => {
      const c = el("div", "do-c");
      c.appendChild(el("span", "do-l", lab));
      const v = el("div", "do-v"); v.appendChild(el("b", null, big)); if (sub) v.appendChild(el("small", null, sub)); c.appendChild(v);
      if (pct != null) { const pb = el("div", "dash-pb"); const f = el("span", "dash-pf " + cls); f.style.width = Math.max(0, Math.min(100, pct)) + "%"; pb.appendChild(f); c.appendChild(pb); }
      return c;
    };
    one.appendChild(ocell("Titular", par.starts + "/" + par.played, par.pctStart + "%", par.pctStart, "green"));
    const jDen = par.jPlayed != null ? par.jPlayed : par.jornada;
    one.appendChild(ocell("Partidos", par.played + "/" + jDen, "jugados", jDen ? (par.played / jDen) * 100 : 0, "blue"));
    one.appendChild(ocell("Minutos", String(par.totalMin), "de " + par.maxMin + " (" + par.pctMin + "%)", par.maxMin ? (par.totalMin / par.maxMin) * 100 : 0, "purple"));
    box.appendChild(one);
    // Fichaje tardío: Futmondo no da el detalle de los primeros partidos y estas cifras no los incluyen (Pablo García, 11/11/2026).
    { const faltan = (Number(jDen) || 0) - ((par.byJornada || []).length || 0);
      if (par.byJornada && faltan > 0) box.appendChild(el("div", "dash-note", (faltan === 1 ? "Falta 1 partido" : "Faltan " + faltan + " partidos") + " en esta cuenta: ni Futmondo ni FotMob dan sus minutos con seguridad.")); }

    box.appendChild(el("div", "dash-sect", "Disponibilidad & disciplina"));
    const av = el("div", "dash-avail");
    const acell = (lab, val, sub) => { const c = el("div", "dash-a"); c.appendChild(el("div", "dash-al", lab)); c.appendChild(el("div", "dash-av", String(val))); c.appendChild(el("div", "dash-as", sub)); return c; };
    const inj = status && String(status).indexOf("injured") === 0;
    const sanct = (Number(par.reds) || 0) + (status === "redcard" ? 1 : 0);
    av.appendChild(acell("Banquillo", par.bench, "Entró " + par.bench + " " + (par.bench === 1 ? "vez" : "veces")));
    av.appendChild(acell("Sanciones", sanct, sanct ? "Sancionado" : "Limpio"));
    av.appendChild(acell("Lesiones", inj ? 1 : 0, inj ? "Lesionado" : "100% apto"));
    box.appendChild(av);
    return box;
  }

  function renderFicha(d, p) {
    const root = el("div", "ficha");
    const colA = el("div", "ficha-side ficha-side-a"), colB = el("div", "ficha-side ficha-side-b");

    // Caja de estado (como Comuniate): "ESTADO DEL JUGADOR / En forma".
    const liveP = (all || []).find((x) => String(x.id) === String(d.id || p.id)) || p;
    // Si nuestro registro de estados va por delante de Futmondo, manda el del mercado (ya combinado)
    const stat = String(liveP.estReg ? (liveP.status || "") : d.estReg ? (d.status || "") : (d.status || p.status || ""));
    const bad = stat === "redcard" || stat.indexOf("injured") === 0;
    const warn = stat === "doubt";
    const toc = !bad && !warn && liveP.toc ? liveP.toc : null;
    const sb = el("div", "pp-status" + (bad ? " bad" : (warn || toc) ? " warn" : " ok"));
    sb.appendChild(el("span", "pp-status-ico", bad ? "✕" : (warn || toc) ? "?" : "✓"));
    const stx = el("div", "pp-status-tx");
    stx.appendChild(el("div", "pp-status-k", "ESTADO DEL JUGADOR"));
    stx.appendChild(el("div", "pp-status-v", toc ? "Tocado · " + toc.d + (toc.t ? " " + toc.t : "") : statusLabel(stat)));
    if ((liveP.estInfo || d.estInfo) && (bad || warn)) stx.appendChild(el("div", "pp-status-i", liveP.estInfo || d.estInfo));
    sb.appendChild(stx);
    colA.appendChild(sb);
    const head = el("div", "ficha-head-center");
    const ph = el("div", "mcard-photo");
    ph.appendChild(posRing(photoImg(d.photo || p.photo, "mcard-img"), d.role || p.role, d.role2 || p.role2));
    const rb = roleBadge(d.role || p.role), rb2 = roleBadge(d.role2 || p.role2);
    if (rb) ph.appendChild(el("span", "mcard-role" + (rb2 ? " multi" : "") + " posb posb-" + posCls(p.role), rb + (rb2 ? " · " + rb2 : "")));
    const fst = statusInfo(d.status || p.status);
    if (fst) ph.appendChild(el("span", "mcard-badge " + fst.cls, fst.label));
    head.appendChild(ph);
    head.appendChild(el("h2", "ficha-name", d.name || p.name || ""));
    const teamName = d.team || p.team || "";
    const teamLogo = d.logo || p.logo || "";
    const ageN = Number(d.age || p.age) || 0;
    const ageTxt = ageN ? (ageN + " años") : "";
    if (ageTxt || teamName || teamLogo) {
      const tt = el("div", "ficha-team");
      if (teamLogo) { const lg = el("img"); lg.src = teamLogo; lg.alt = ""; lg.loading = "lazy"; tt.appendChild(lg); clubLink(lg, teamName); }
      if (ageTxt) tt.appendChild(el("span", null, ageTxt + (teamName ? " · " : "")));
      if (teamName) tt.appendChild(clubLink(el("span", null, teamName), teamName));
      head.appendChild(tt);
    }
    // Puntos, media y partidos: lo primero que se mira, justo debajo del nombre (antes quedaban a más de una pantalla).
    const stats = el("div", "ficha-stats ficha-stats-top");
    const st = (label, val, cls) => { const c = el("div", "ficha-stat " + (cls || "")); c.appendChild(el("div", "fs-val", String(val))); c.appendChild(el("div", "fs-lab", label)); stats.appendChild(c); };
    st("Puntos", d.points || 0, "fs-p");
    st("Media", String(Math.round((Number(d.average) || 0) * 10) / 10).replace(".", ","), "fs-a");
    st("Partidos", d.matches5 || 0, "fs-m");
    head.appendChild(stats);
    // Amarillas en LaLiga esta temporada (FotMob). Solo si el jugador se identifica sin dudas; con 4, 9… se avisa de que está a una de la sanción.
    { const pinta = () => {
        const v = amarillasDe(p);
        if (v == null || head.querySelector(".ficha-am")) return;
        const a1 = el("div", "ficha-am" + (v % 5 === 4 ? " warn" : ""));
        a1.appendChild(el("i", "ficha-am-c"));
        a1.appendChild(el("b", null, v + (v === 1 ? " amarilla" : " amarillas")));
        if (v % 5 === 4) a1.appendChild(el("span", null, "A una de la sanción"));
        stats.insertAdjacentElement("afterend", a1);
      };
      // Cambios: a quién le cambian casi siempre y quién entra (datos reales de los partidos)
      const pintaSub = () => {
        const c = cambioDe(p.name, p.team);
        if (!c || head.querySelector(".ficha-sub")) return;
        const d = el("div", "ficha-sub");
        d.appendChild(el("i", null, "⇄"));
        d.appendChild(el("span", null, "Le cambian en " + c.sale + " de " + c.tit + " partidos, hacia el minuto " + c.min + (c.rev ? ". Suele entrar " + c.rev.n : "") + "."));
        (head.querySelector(".ficha-am") || stats).insertAdjacentElement("afterend", d);
      };
      if (subsData) pintaSub(); else cargarSubs(pintaSub);
      if (ldData) pinta(); else fetch(API + "/lideres").then((r) => r.json()).then((dd) => { if (dd && Array.isArray(dd.goles)) { ldData = dd; pinta(); } }).catch(() => {}); }
    if (p.id || d.id) {
      const cb = el("button", "ficha-cmp", "⚖ Comparar");
      cb.type = "button";
      cb.addEventListener("click", () => {
        try { localStorage.setItem("gf:cmp:sel:v1", JSON.stringify({ a: String(p.id || d.id), b: null, at: Date.now() })); } catch (e) {}
        location.href = "/fantasy/guiafantasy/comparador";
      });
      head.appendChild(cb);
    }
    // Demarcación: píldora ancha con la posición principal + chips de las secundarias
    {
      const ROLE_AB = { portero: "PT", defensa: "DF", centrocampista: "MC", delantero: "DL" };
      const r1 = String(d.role || p.role || "").toLowerCase(), r2 = String(d.role2 || p.role2 || "").toLowerCase();
      if (r1) {
        const dm = el("div", "ficha-dem");
        const bar = el("div", "ficha-dem-bar");
        const m1 = el("div", "ficha-dem-main posb-" + posCls(r1));
        m1.appendChild(el("span", "ficha-dem-ab", ROLE_AB[r1] || ""));
        m1.appendChild(el("span", null, roleFull(r1)));
        bar.appendChild(m1);
        if (r2) bar.appendChild(el("div", "ficha-dem-sec posb-" + posCls(r2), ROLE_AB[r2] || ""));
        dm.appendChild(bar);
        head.appendChild(dm);
      }
    }
    // Próximos 4 partidos (se rellenan al llegar los datos de las jornadas)
    const fixBox = el("div", "ficha-fix");
    fixBox.appendChild(el("div", "ficha-fix-k", "Próximos partidos"));
    const fixRow = el("div", "ficha-fix-row");
    fixBox.appendChild(fixRow);
    head.appendChild(fixBox);
    (async () => {
      const cur = Number(d.jornada) || Number(p.jornadaFf) || 0;
      if (!cur) { fixBox.remove(); return; }
      const nrm = (x) => stripAccents(String(x || "")).replace(/[^a-z0-9 ]/g, "").trim();
      const sameT = (a1, b1) => { const x = nrm(a1), y = nrm(b1); if (!x || !y) return false; if (teamCanon(a1) === teamCanon(b1)) return true; return x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0; };
      const rs = await Promise.all([0, 1, 2, 3, 4, 5].filter((k) => cur + k <= 38).map((k) => fetch(API + "/jornada?jornada=" + (cur + k)).then((r) => r.json()).then((j) => ({ k, j })).catch(() => ({ k, j: {} }))));
      const out = [];
      rs.forEach((r) => (r.j.matches || []).forEach((m) => {
        if (m.live || out.length >= 4) return;
        const home = sameT(m.home, teamName), away = sameT(m.away, teamName);
        if (home || away) out.push({ j: cur + r.k, home, crest: home ? m.awayCrest : m.homeCrest, rival: home ? m.away : m.home, day: m.tbc ? "" : m.day, date: m.tbc ? "" : m.date, time: m.tbc ? "" : m.time, tbc: !!m.tbc });
      }));
      if (!out.length) { fixBox.remove(); return; }
      out.forEach((n) => {
        const c = el("div", "ficha-fix-it");
        const top = el("div", "ffx-top");
        top.appendChild(el("span", "ffx-j", "J" + n.j));
        top.appendChild(haIcon(n.home));
        c.appendChild(top);
        const mid = el("div", "ffx-mid");
        if (n.crest) { const im = el("img"); im.src = n.crest; im.alt = ""; im.loading = "lazy"; mid.appendChild(im); }
        mid.appendChild(el("b", "ffx-rival", n.rival || ""));
        c.appendChild(mid);
        const when = [n.day, n.date].filter(Boolean).join(" ");
        const dd = el("div", "ffx-d");
        if (n.tbc) dd.textContent = "Fecha por confirmar";
        else { dd.appendChild(el("span", null, when)); if (n.time) dd.appendChild(el("span", "ffx-h", n.time)); }
        c.appendChild(dd);
        fixRow.appendChild(c);
      });
    })();
    head.appendChild(el("div", "ficha-val", money(d.value || p.value) + " €"));
    // Con el mercado cargado manda su "change" (ya corregido si es un movimiento viejo); si no, el de la ficha.
    const chg = Number((all && all.length && liveP !== p && liveP.change != null) ? liveP.change : (d.change != null ? d.change : p.change)) || 0;
    (function () {
      const row = el("div", "vchips");
      const mk = (lab, v) => {
        v = Number(v);
        if (!isFinite(v)) return;
        const c = el("div", "vchip " + (v > 0 ? "up" : v < 0 ? "down" : "flat"));
        c.appendChild(el("span", "vc-l", lab));
        c.appendChild(el("b", "vc-v", v === 0 ? "Sin cambio" : (v > 0 ? "▲ +" : "▼ −") + formatDots(Math.abs(v)) + " €"));
        row.appendChild(c);
      };
      mk("Hoy", chg);
      const vv = (days) => { const x = (d.valores || []).find((o) => o.days === days && o.diff != null); return x ? x.diff : null; };
      const d5 = vv(5), d30 = vv(30);
      if (d5 != null) mk("5 días", d5);
      if (d30 != null) mk("30 días", d30);
      if (d.temporada && d.temporada.n >= 2) mk("Temporada", d.temporada.diff);
      if (row.children.length) head.appendChild(row);
    })();
    // Opciones de ser titular (el % de FutbolFantasy). El estado del jugador va solo en la caja de arriba, nunca aquí.
    if (!bad) {
      const pb = liveP.prob != null ? liveP.prob : p.prob;
      const txt = pb != null ? (pb >= 70 ? "Titular probable" : pb >= 40 ? "En duda para el once" : "Suplente probable") : String(d.pronostico || "").replace(/[^\wáéíóúñ ]/gi, "").trim();
      if (txt) {
        // Color según lo cerca que está del once: verde (titular), ámbar (dudoso o rotación), gris (suplente)
        const tono = pb != null ? (pb >= 70 ? "g" : pb >= 40 ? "a" : "s") : /^Titular/.test(txt) ? "g" : /^Probable/.test(txt) ? "a" : "s";
        const pr = el("div", "ficha-pron ficha-tit ficha-tit-" + tono);
        pr.appendChild(el("i", "ficha-tit-dot"));
        pr.appendChild(el("span", "ficha-tit-k", "Titularidad"));
        pr.appendChild(el("b", "ficha-tit-v", txt === "Probable" ? "Entra en la rotación" : txt === "Suplente" ? "Suplente probable" : txt));
        if (pb != null) pr.appendChild(el("span", "ficha-tit-pct", pb + "%"));
        head.appendChild(pr);
      }
    }
    if (d.fichaje && d.fichaje.date) head.appendChild(el("div", "ficha-fichaje", "🖊️ Fichado: " + d.fichaje.date + (d.fichaje.club ? " · " + d.fichaje.club : "")));
    colA.appendChild(head);

    if (d.participacion) colA.appendChild(renderParticipacion(d.participacion, d.status || p.status));


    const colL = el("div", "ficha-col");
    const colR = el("div", "ficha-col");

    const fit = (d.fitness || []).map((x) => Number(x) || 0);
    const ms = d.matches || [];
    const j0 = Number(d.jornada) || 0;
    if (ms.length || fit.length) {
      colL.appendChild(el("div", "estado-title", "Puntos por jornada (Futmondo Social)"));
      const tbl = el("div", "ficha-matches");
      const valByR = {}, rivals = {};
      // fitness va en orden cronológico (por fecha), no por jornada: con jornadas aplazadas J6 puede jugarse antes que J5.
      const msd = ms.slice().sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0) || b.r - a.r);
      // Futmondo marca un partido como terminado antes de publicar sus puntos: mientras tanto el último valor de
      // fitness es el del partido anterior. d.fitLag = partidos terminados de su equipo aún sin publicar (el servidor
      // lo calcula): esos partidos se quedan sin puntos ("—") en vez de enseñar los del anterior. Solo cuentan
      // los partidos terminados (uno en juego tampoco tiene puntos todavía).
      const lagN = Number(d.fitLag) || 0;
      const waitR = {};
      msd.filter((m) => m.finished !== false).forEach((m, k) => {
        const i = k - lagN;
        if (i < 0) { waitR[m.r] = true; return; }
        if (i < fit.length) valByR[m.r] = Math.round(fit[fit.length - 1 - i]);
      });
      ms.forEach((m) => { rivals[m.r] = m; });
      const topJ = j0 || Math.max.apply(null, ms.filter((x) => x.r % 1 === 0).map((x) => x.r).concat([0]));
      const pendingHist = []; let hasCalc = false; const notaRows = [];
      // Partidos ADELANTADOS ya jugados (J23 el 2/12: Futmondo los numera 1.5): van aparte, arriba, con la etiqueta «Adelantado» y sus puntos.
      const adelKeys = ms.filter((x) => x.r % 1 !== 0 || x.r > topJ).map((x) => x.r).sort((a, b) => b - a);
      const keys = adelKeys.concat(Array.from({ length: topJ }, (_, i) => topJ - i));
      for (const j of keys) {
        const row = el("div", "fm-row");
        const adelM = (j % 1 !== 0 || j > topJ) ? rivals[j] : null;
        row.appendChild(el("span", "fm-j", adelM ? (adelM.adel ? "J" + adelM.adel : "Adel.") : "J" + j));
        const m = rivals[j];
        const body = el("div", "fm-body");
        row.appendChild(body);
        if (m) {
          const rival = (m.home === d.team) ? m.away : (m.away === d.team ? m.home : (m.away || m.home || ""));
          const casa = m.home === d.team;
          // Rival: escudo + nombre (lleva a su club) + casa/fuera
          const rl = el("div", "fm-rival");
          const rlogo = (all || []).find((x) => x.logo && x.team && teamCanon(x.team) === teamCanon(rival));
          if (rlogo) { const ci = el("img", "fm-rcrest"); ci.src = rlogo.logo; ci.alt = ""; ci.loading = "lazy"; rl.appendChild(clubLink(ci, rival)); }
          rl.appendChild(clubLink(el("span", "fm-rname", rival), rival));
          const vc = el("span", "fm-venue " + (casa ? "h" : "a")); vc.appendChild(haIcon(casa)); vc.appendChild(document.createTextNode(casa ? "Casa" : "Fuera")); rl.appendChild(vc);
          if (adelM) rl.appendChild(el("span", "fm-adel", "Adelantado"));
          body.appendChild(rl);
          const chips = el("div", "fm-chips");
          const mn = Number(m.mins) || 0;
          if (mn > 0) {
            let tg, tgCls = "";
            if (m.sub) { tg = "▲ entró · " + mn + "'"; tgCls = "fm-in"; }
            else if (mn >= 85) { tg = "90'"; }
            else { tg = "▼ salió · " + mn + "'"; tgCls = "fm-out"; }
            chips.appendChild(el("span", "fm-min " + tgCls, tg));
          } else chips.appendChild(el("span", "fm-min fm-out", m.fot === "x" ? "No convocado" : m.fot === "b" ? "No jugó · banquillo" : m.finished ? "No jugó · 0'" : "0'"));
          if (m.fot) { const fo = el("span", "fm-src", "Minutos de FotMob"); fo.title = "Futmondo no da el detalle de este partido: los minutos son de la alineación de FotMob"; chips.appendChild(fo); }
          body.appendChild(chips);
          // Qué pasó en el partido (datos reales del partido): goles, asistencias, portería a cero, tarjetas, penaltis, nota.
          const E = m.ev || {};
          const evs = [];
          if (E.g) evs.push([E.g + (E.g > 1 ? " goles" : " gol"), "g"]);
          if (E.a) evs.push([E.a + (E.a > 1 ? " asistencias" : " asistencia"), "a"]);
          if (E.cs) evs.push(["Portería a cero", "cs"]);
          if (E.ps) evs.push(["Penalti parado", "g"]);
          if (E.pw) evs.push(["Penalti provocado", "a"]);
          if (E.pm) evs.push(["Penalti fallado", "bad"]);
          if (E.pc) evs.push(["Penalti cometido", "bad"]);
          if (E.og) evs.push(["Gol en propia", "bad"]);
          if (Number(m.yellow) > 0) evs.push(["Amarilla", "y"]);
          if (Number(m.red) > 0) evs.push(["Roja", "bad"]);
          if (E.sv >= 3) evs.push([E.sv + " paradas", "cs"]);
          evs.forEach((x) => {
            const sp = el("span", "fm-ev ev-" + x[1]);
            if (x[0] === "Amarilla" || x[0] === "Roja") sp.appendChild(el("i", "fm-card " + (x[0] === "Roja" ? "r" : "y"))); // símbolo de la tarjeta (Edu 02/11)
            sp.appendChild(document.createTextNode(x[0]));
            chips.appendChild(sp);
          });
          chips.classList.toggle("many", chips.children.length >= 4); // con muchos datos se permite pasar a otra línea; si no, todo en una
          // La nota de FotMob se pide aparte (una vez por jugador) y se añade a esta línea cuando llega
          try {
            const dt = new Date(m.date);
            if (m.finished && !isNaN(dt)) { const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(dt).replace(/-/g, ""); notaRows.push({ key: ymd + "|" + m.home + "|" + m.away, chips: chips }); }
          } catch (e) {}
          let v = valByR[j] != null ? valByR[j] : null;
          let calc = false;
          // Jornadas fuera de los 5 últimos partidos que publica Futmondo: se calculan con las reglas de la liga
          // (AS, Marca y SofaScore al 50 % + estadísticas básicas) a partir de los datos reales del partido.
          if (v == null && m.lg != null && !waitR[j]) { v = Math.round(Number(m.lg)); calc = true; }
          const ps = el("span", "fm-pts " + (v != null ? "pt-" + ptClass(v) : "pt-st") + (calc ? " pt-calc" : ""), v != null ? String(v) : "—");
          if (waitR[j] && v == null) ps.title = "Futmondo aún no ha publicado los puntos de este partido";
          if (calc) { ps.title = "Calculado con las reglas de tu liga (Futmondo solo publica los últimos 5 partidos)"; hasCalc = true; }
          if (v != null) { row.style.setProperty("--bar", Math.max(5, Math.min(100, (v / 20) * 100)) + "%"); row.classList.add("has-bar", "rb-" + ptClass(v)); }
          if (v == null || calc) pendingHist.push([j, ps]);
          row.appendChild(ps);
        } else {
          row.classList.add("fm-row-no");
          const nj = el("span", "fm-nojugo");
          nj.appendChild(el("i", "fm-nj-dot"));
          const njT = el("span", null, "No jugó");
          nj.appendChild(njT);
          body.appendChild(nj);
          const njPts = el("span", "fm-pts fm-pts-no", "—");
          row.appendChild(njPts);
          if (j === topJ && d.team) { // ¿de verdad no jugó, o su partido aún no ha acabado?
            fetch(API + "/jornada?jornada=" + j).then((r) => r.json()).then((jj) => {
              const tc = teamCanon(d.team);
              const mm = (jj.matches || []).find((x) => teamCanon(x.home) === tc || teamCanon(x.away) === tc);
              if (!mm || (mm.live && mm.live.state === "final")) return;
              nj.classList.remove("fm-nojugo"); nj.classList.add("fm-pend"); row.classList.remove("fm-row-no");
              if (mm.live && mm.live.state === "live") {
                njT.textContent = "En juego" + (mm.live.minute ? " · " + mm.live.minute : "");
                njPts.textContent = "●"; njPts.className = "fm-pts fm-live"; njPts.title = "Partido en juego";
              } else {
                let dia = "";
                try {
                  const q = String(mm.date || "").split("/").map(Number), now = new Date();
                  if (q.length >= 2 && q[0] && q[1]) {
                    let dt = new Date(now.getFullYear(), q[1] - 1, q[0]);
                    if (dt.getTime() < now.getTime() - 180 * 864e5) dt = new Date(now.getFullYear() + 1, q[1] - 1, q[0]);
                    dia = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"][dt.getDay()] + " " + q[0] + "/" + q[1];
                  }
                } catch (e) {}
                njT.textContent = dia ? "Se juega el " + dia + (mm.time ? " · " + mm.time : "") : "Aún no se ha jugado" + (mm.time ? " · " + mm.time : "");
              }
            }).catch(() => {});
          }
        }
        tbl.appendChild(row);
      }
      colL.appendChild(tbl);
      if (hasCalc) colL.appendChild(el("p", "fm-legend", "Borde punteado: puntos calculados con las reglas de tu liga (Futmondo solo publica los últimos 5 partidos)."));
      // Jornadas fuera de las 5 últimas: se completan con el histórico de puntos de la liga guardado.
      if (notaRows.length && d.name) {
        const nq = notaRows.map((x) => x.key).join(";");
        fetch(API + "/notas-fotmob?name=" + encodeURIComponent(d.name) + "&ms=" + encodeURIComponent(nq)).then((r) => r.json()).then((jn) => {
          const nt = (jn && jn.notas) || {};
          notaRows.forEach((x) => {
            if (nt[x.key] == null || x.chips.querySelector(".ev-rt")) return;
            const sp = el("span", "fm-ev ev-rt"); sp.appendChild(el("small", null, "Nota FotMob")); sp.appendChild(el("b", null, String(nt[x.key].toFixed ? nt[x.key].toFixed(1) : nt[x.key]).replace(".", ",")));
            x.chips.appendChild(sp);
            // La nota es un dato más de la línea: si no cabe, que baje a la siguiente en vez de
            // solaparse con el número de puntos (antes se salía por delante del círculo).
            x.chips.classList.add("many");
          });
        }).catch(() => {});
      }
      if (pendingHist.length && (p.id || d.id)) {
        const hid = String(p.id || d.id);
        fetch(API + "/historial-puntos?ids=" + encodeURIComponent(hid)).then((r) => r.json()).then((h) => {
          const o = (h && h.pts && h.pts[hid]) || {};
          pendingHist.forEach((x) => {
            const v = o[x[0]];
            if (v == null || !x[1].isConnected) return;
            x[1].textContent = String(Math.round(Number(v)));
            x[1].className = "fm-pts pt-" + ptClass(Number(v));
            x[1].removeAttribute("title");
          });
        }).catch(() => {});
      }
    }

    const vals = d.valores || [];
    if ((vals.length && vals.some((x) => x.v != null)) || (d.temporada && d.temporada.n >= 2)) {
      colR.appendChild(el("div", "estado-title", "Valor de mercado"));
      if (d.temporada && d.temporada.n >= 2) {
        const tt = d.temporada;
        const tup = tt.diff >= 0;
        const srow = el("div", "fv-season");
        srow.appendChild(el("span", "fvs-label", "Temporada"));
        srow.appendChild(el("span", "fvs-diff " + (tup ? "up" : "down"), (tup ? "▲ +" : "▼ −") + formatDots(Math.abs(tt.diff)) + " € (" + (tup ? "+" : "−") + Math.abs(tt.pct).toFixed(1).replace(".", ",") + "%)"));
        srow.appendChild(el("span", "fvs-range", tt.desde + " → " + tt.hasta));
        colR.appendChild(srow);
      }
      const serie = (d.temporada && d.temporada.serie) || [];
      let streak = 0, ssign = 0;
      for (let i = serie.length - 1; i > 0; i--) {
        const dd = Number(serie[i].v) - Number(serie[i - 1].v);
        if (dd === 0) break;
        const s = dd > 0 ? 1 : -1;
        if (ssign === 0) ssign = s;
        if (s !== ssign) break;
        streak++;
      }
      if (streak > 0) {
        colR.appendChild(el("div", "fv-streak " + (ssign > 0 ? "up" : "down"),
          (ssign > 0 ? "📈 Lleva " : "📉 Lleva ") + streak + " día" + (streak === 1 ? "" : "s") + (ssign > 0 ? " subiendo" : " bajando")));
      }
      const valsSeries = serie.length >= 2 ? serie.map((x) => x.v) : vals.filter((x) => x.v != null).reverse().map((x) => x.v);
      if (valsSeries.length >= 2) {
        const W = 520, H = 220, pl = 48, pr = 10, pt = 12, pb = 26;
        const maxv = Math.max.apply(null, valsSeries);
        const minv = Math.min.apply(null, valsSeries);
        const nn = valsSeries.length;
        const xf = (i) => pl + (i / (nn - 1)) * (W - pl - pr);
        const yf = (v) => H - pb - ((v - minv) / Math.max(1, maxv - minv)) * (H - pt - pb);
        const svgNS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", "0 0 " + W + " " + H);
        svg.setAttribute("class", "ficha-chart");
        const steps = 4;
        for (let k = 0; k <= steps; k++) {
          const v = minv + (maxv - minv) * (k / steps);
          const yy = yf(v);
          const gl = document.createElementNS(svgNS, "line");
          gl.setAttribute("x1", pl); gl.setAttribute("x2", W - pr); gl.setAttribute("y1", yy.toFixed(1)); gl.setAttribute("y2", yy.toFixed(1));
          gl.setAttribute("stroke", "rgba(255,255,255,0.10)");
          svg.appendChild(gl);
          const tl = document.createElementNS(svgNS, "text");
          tl.setAttribute("x", pl - 6); tl.setAttribute("y", (yy + 3).toFixed(1));
          tl.setAttribute("text-anchor", "end"); tl.setAttribute("class", "fx-lab");
          tl.textContent = (v / 1000000).toFixed(0) + "M";
          svg.appendChild(tl);
        }
        const nlab = 7;
        for (let k = 0; k < nlab; k++) {
          const i = Math.round((k / (nlab - 1)) * (nn - 1));
          const tl = document.createElementNS(svgNS, "text");
          tl.setAttribute("x", xf(i).toFixed(1)); tl.setAttribute("y", H - 8);
          tl.setAttribute("text-anchor", "middle"); tl.setAttribute("class", "fx-lab");
          tl.textContent = (serie.length >= 2 && serie[i]) ? serie[i].d : "";
          svg.appendChild(tl);
        }
        const dLine = valsSeries.map((v, i) => (i ? "L" : "M") + xf(i).toFixed(1) + " " + yf(v).toFixed(1)).join(" ");
        const area = document.createElementNS(svgNS, "path");
        area.setAttribute("d", dLine + " L" + xf(nn - 1).toFixed(1) + " " + (H - pb) + " L" + xf(0).toFixed(1) + " " + (H - pb) + " Z");
        area.setAttribute("fill", "rgba(34,197,94,0.12)");
        svg.appendChild(area);
        const pa = document.createElementNS(svgNS, "path");
        pa.setAttribute("d", dLine);
        pa.setAttribute("fill", "none");
        pa.setAttribute("stroke", "#22c55e");
        pa.setAttribute("stroke-width", "2.5");
        pa.setAttribute("stroke-linejoin", "round");
        svg.appendChild(pa);
        colR.appendChild(svg);
      }
      if (serie.length >= 2) {
        const thead = el("div", "fv-thead");
        thead.appendChild(el("span", null, "Fecha"));
        thead.appendChild(el("span", null, "Subida/Bajada"));
        thead.appendChild(el("span", null, "Valor"));
        colR.appendChild(thead);
        const tb = el("div", "fv-table");
        for (let i = serie.length - 1; i >= 0; i--) {
          const cur = serie[i], prev = serie[i - 1];
          const diff = prev ? cur.v - prev.v : null;
          const pv = prev && prev.v ? (diff / prev.v) * 100 : null;
          const row = el("div", "fv-trow");
          row.appendChild(el("span", "fv-td", cur.d));
          row.appendChild(el("span", "fv-td " + (diff > 0 ? "up" : diff < 0 ? "down" : ""),
            diff == null ? "—" : (diff >= 0 ? "+" : "−") + formatDots(Math.abs(diff)) + (pv != null ? " (" + (pv >= 0 ? "+" : "−") + Math.abs(pv).toFixed(2).replace(".", ",") + "%)" : "")));
          row.appendChild(el("span", "fv-td fv-tval", money(cur.v) + " €"));
          tb.appendChild(row);
        }
        colR.appendChild(tb);
      }
    }
    const temp = d.temporadas || [];
    if (temp.length) {
      colR.appendChild(el("div", "estado-title", "Temporadas anteriores"));
      const t = el("div", "ficha-vals");
      temp.forEach((x) => {
        const r = el("div", "fv-row");
        r.appendChild(el("span", "fv-label", x.season));
        r.appendChild(el("span", "fv-diff", x.points + " pts" + (x.games ? " · " + x.games + " part." : "")));
        const tv = el("span", "fv-val");
        if (x.logo) { const lg = el("img", "fv-crest"); lg.src = x.logo; lg.alt = ""; lg.loading = "lazy"; tv.appendChild(lg); }
        if (x.team) tv.appendChild(el("span", null, x.team));
        r.appendChild(tv);
        t.appendChild(r);
      });
      colR.appendChild(t);
    }
    colA.appendChild(colL); colB.appendChild(colR);
    root.appendChild(colA); root.appendChild(colB);
    // Últimas noticias sobre el jugador (abajo del todo)
    {
      const nm = d.name || p.name || "";
      const sec = el("section", "ficha-news");
      root.appendChild(sec);
      (async () => {
        let list = (lastNews && lastNews.noticias) || null;
        if (!list) { try { list = ((await (await fetch(API + "/noticias")).json()) || {}).noticias || []; } catch (e) { list = []; } }
        const hit0 = list.filter((x) => x.pid ? String(x.pid) === String(d.id || p.id) : newsMentions(x.title, nm, d.team || p.team || ""));
        let hit = hit0;
        hit = hit.slice(0, 3);
        // La caja de estado enlaza con la noticia que lo explica (la última de cambio de estado de este jugador)
        try {
          const ne = hit0.find((x) => x.auto === "estado");
          const caja = root.querySelector(".pp-status");
          if (ne && caja && !caja.querySelector(".pp-status-go")) {
            const go = el("a", "pp-status-go", "Ver noticia ›"); go.href = newsHref(ne.link);
            go.addEventListener("click", (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) return; ev.preventDefault(); closeModal(); switchTab("noticias"); openNoticiaInline(ne.link, ne.title); });
            caja.appendChild(go); caja.classList.add("pp-status-show"); // con noticia reciente se enseña también cuando está disponible
          }
        } catch (e) {}
        if (!hit.length) { sec.remove(); return; }
        sec.appendChild(el("h3", "ficha-news-h", "Últimas noticias sobre " + nm));
        const g = el("div", "ficha-news-grid");
        hit.forEach((x) => {
          const a1 = el("a", "ficha-news-it"); a1.href = newsHref(x.link);
          a1.addEventListener("click", (ev) => { if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button === 1) return; ev.preventDefault(); closeModal(); switchTab("noticias"); openNoticiaInline(x.link, x.title); });
          if (x.auto === "estado" && window.EduThumb && window.EduThumb.el) { a1.classList.add("ficha-news-st"); const bx = el("div", "ficha-news-pic"); bx.appendChild(ethFor(x)); a1.appendChild(bx); }
          else {
            const im = el("img"); im.alt = ""; im.loading = "lazy"; im.src = newsImgOf(x);
            im.addEventListener("error", () => { im.src = newsFallbackImg(x.title); }, { once: true });
            a1.appendChild(im);
          }
          const t = el("div", "ficha-news-t"); t.appendChild(el("span", null, x.title || "")); t.appendChild(el("small", null, (x.date || "") + (x.time ? " · " + x.time : ""))); a1.appendChild(t);
          g.appendChild(a1);
        });
        sec.appendChild(g);
      })();
    }
    return root;
  }

  // ---------- Páginas de club (/equipos y /equipos/<club>) ----------
  function teamSlug(n) { return stripAccents(String(n || "")).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function eqOpen() {
    const main = document.querySelector(".quiniela-main");
    if (!main) return null;
    main.classList.add("mpage-open");
    // La barra Inicio / Noticias / Mercado… se queda arriba también en las páginas de clubes.
    document.querySelectorAll(".cx-sub").forEach((e) => e.classList.remove("hidden"));
    document.querySelectorAll("#tabsNav .tab, .gd .on, .mk-seg .on").forEach((e) => { e.classList.remove("active", "on"); e.removeAttribute("aria-current"); });
    document.querySelectorAll(".tab-panel").forEach((e) => e.classList.add("hidden"));
    const ch = $("cxChrome"); if (ch) ch.classList.add("hidden");
    const box = el("section", "panel mpage eq-page");
    main.appendChild(box);
    return box;
  }
  function eqBack(box) {
    const bar = el("div", "eq-backbar");
    // Un solo botón: «Todos los equipos» (sin «Volver» al lado)
    const a = el("a", "bk");
    a.innerHTML = "<svg class=\"gi\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M15 5l-7 7 7 7\"/></svg><span class=\"bk-t\">Todos los equipos</span>";
    a.href = "/equipos";
    // Si vienes de la Quiniela o la Porra (tocando un escudo), el botón te devuelve allí, al mismo punto
    try {
      const rf = document.referrer ? new URL(document.referrer) : null;
      const mm = rf && rf.origin === location.origin ? rf.pathname.match(/^\/fantasy\/(quiniela|porra)\//) : null;
      if (mm) {
        a.querySelector(".bk-t").textContent = mm[1] === "quiniela" ? "La Quiniela" : "La Porra";
        a.href = rf.pathname;
        a.addEventListener("click", (e) => { if (history.length > 1) { e.preventDefault(); history.back(); } });
      }
    } catch (e) {}
    bar.appendChild(a);
    box.appendChild(bar);
  }
  async function eqTeams() {
    const d = await (await fetch(API + "/equipos")).json();
    return (d && d.teams) || [];
  }
  function eqMoney(v) { v = Number(v) || 0; return v >= 1e6 ? (v / 1e6).toFixed(v >= 1e8 ? 0 : 1).replace(".", ",") + " M€" : money(v) + " €"; }
  function eqFacts(tc) {
    const sq = (all || []).filter((p) => teamCanon(p.team) === tc);
    let val = 0, bajas = 0, dudas = 0, racha = 0;
    sq.forEach((p) => {
      val += Number(p.value) || 0;
      const st = String(p.status || "");
      if (st === "redcard" || st.indexOf("injured") === 0) bajas++; else if (st === "doubt") dudas++;
      const f = (p.fitness || []).slice(-3);
      if (f.length === 3 && f.every((x) => Number(x) > 0)) racha++;
    });
    return { n: sq.length, val, bajas, dudas, racha };
  }
  async function renderTeamsIndex() {
    const box = eqOpen(); if (!box) return;
    const hero = el("div", "eqi-hero");
    hero.appendChild(el("h2", "eq-h1", "Equipos"));
        box.appendChild(hero);
    const grid = el("div", "eq-grid eq-list");
    box.appendChild(grid);
    let teams = [];
    try { teams = await eqTeams(); } catch (e) {}
    if (!teams.length) { grid.appendChild(el("p", "muted small", "No se pudieron cargar los equipos.")); return; }
    if (!all || !all.length) { try { await load(); } catch (e) {} }
    teams.slice().sort((a, b) => a.name.localeCompare(b.name, "es")).forEach((t) => {
      const a = el("a", "eq-tile");
      a.href = "/equipos/" + teamSlug(t.name);
      const cw = el("span", "eq-tile-cw");
      if (t.logo) { const im = el("img"); im.src = t.logo; im.alt = ""; im.loading = "lazy"; cw.appendChild(im); }
      a.appendChild(cw);
      const tx = el("span", "eq-tile-tx");
      tx.appendChild(el("b", null, t.name));
      const f = eqFacts(teamCanon(t.name));
      if (f.n) tx.appendChild(el("small", null, f.n + " jugadores · " + eqMoney(f.val)));
      a.appendChild(tx);
      if (f.bajas || f.dudas) {
        const ch = el("span", "eq-tile-st");
        if (f.bajas) ch.appendChild(el("i", "b", f.bajas + (f.bajas === 1 ? " baja" : " bajas")));
        if (f.dudas) ch.appendChild(el("i", "d", f.dudas + (f.dudas === 1 ? " duda" : " dudas")));
        a.appendChild(ch);
      }
      a.appendChild(el("span", "eq-tile-go", "›"));
      grid.appendChild(a);
    });
  }
  async function renderTeamPage(slug) {
    const box = eqOpen(); if (!box) return;
    eqBack(box);
    const body = el("div", "eq-body");
    box.appendChild(body);
    body.innerHTML = '<div class="mpage-skel" aria-hidden="true"><i class="h"></i><i></i><i></i></div>';
    let timer = null;
    const eqSq = { pos: "delantero", q: "", sort: "points", calOld: false, calAll: false };
    const run = async (first) => {
      // Todo en paralelo (antes iba una cosa detrás de otra)
      const pTeams = eqTeams(), pAll = (!all || !all.length) ? load().catch(() => {}) : Promise.resolve(), pJr = fetch(API + "/jornada").then((r) => r.json()), pCal = fetch(API + "/calendario").then((r) => r.json()).catch(() => null);
      const teams = await pTeams;
      const team = teams.find((t) => teamSlug(t.name) === slug);
      if (!team) { if (first) body.innerHTML = '<p class="muted small">No se encontró ese equipo.</p>'; return false; }
      const tc = teamCanon(team.name);
      await pAll;
      const jr = await pJr;
      const cur = Number(jr && jr.matchday) || 0;
      const jrs = [{ n: cur, ms: (jr && jr.matches) || [], ad: (jr && jr.adelantados) || [] }];
      // Adelantados también de /aplazados (por si una jornada cercana no llegó): mismo dato de football-data
      try { const apx = await (await fetch(API + "/aplazados")).json(); jrs.push({ n: 0, ms: [], ad: ((apx && apx.adelantados) || []).map((x) => Object.assign({}, x, { adelantado: x.matchday, live: x.score ? { state: x.status === "FINISHED" || x.status === "AWARDED" ? "final" : "live", score: x.score } : null })) }); } catch (e) {}
      await Promise.all([cur - 2, cur - 1, cur + 1, cur + 2, cur + 3, cur + 4, cur + 5].filter((n) => n >= 1 && n <= 38).map(async (n) => {
        try { const j2 = await (await fetch(API + "/jornada?jornada=" + n)).json(); jrs.push({ n, ms: (j2 && j2.matches) || [], ad: (j2 && j2.adelantados) || [] }); } catch (e) {}
      }));
      jrs.sort((a, b) => a.n - b.n);
      const mine = [];
      jrs.forEach((j) => j.ms.forEach((m) => { if (teamCanon(m.home) === tc || teamCanon(m.away) === tc) mine.push(Object.assign({ jn: j.n }, m)); }));
      // Partidos ADELANTADOS de una jornada posterior (J23 Real Sociedad–Real Madrid y Barça–Atleti, 2/12/2026): van con su jornada real
      // y, como se juegan antes, son el próximo partido del club (también su once probable).
      const adSeen = new Set();
      jrs.slice().sort((a, b) => (a.n === 0) - (b.n === 0)).forEach((j) => (j.ad || []).forEach((m) => {
        if (!(teamCanon(m.home) === tc || teamCanon(m.away) === tc)) return;
        const k = m.adelantado + "|" + m.home + "|" + m.away; if (adSeen.has(k)) return; adSeen.add(k);
        mine.push(Object.assign({}, m, { jn: Number(m.adelantado) }));
      }));
      mine.sort((a, b) => (kickoffMs(a) || 9e15) - (kickoffMs(b) || 9e15) || a.jn - b.jn);
      const stOf = (m) => (m.live && m.live.state) || "";
      // Calendario completo de la temporada (todas las jornadas). Las jornadas cercanas (arriba) son más frescas: en directo, aplazados, canal.
      // El resto sale de /calendario (football-data). Si falla, queda lo que ya había.
      const full = [];
      try {
        const kk = (jn, h, a) => jn + "|" + teamCanon(h) + "|" + teamCanon(a);
        const seen = new Set();
        const byK = {};
        mine.forEach((m) => { const jn = Number(m.aplazado) || m.jn; const k = kk(jn, m.home, m.away); if (seen.has(k)) return; seen.add(k); const o = Object.assign({}, m, { jn }); byK[k] = o; full.push(o); });
        const cal = await pCal;
        if (cal && cal.teams && cal.matches) {
          const wdF = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short" });
          const dtF = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit" });
          const tmF = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit", hour12: false });
          cal.matches.forEach((r) => {
            const h = cal.teams[r[1]], a = cal.teams[r[2]];
            if (!h || !a || (teamCanon(h.n) !== tc && teamCanon(a.n) !== tc)) return;
            const k = kk(r[0], h.n, a.n);
            // Ya está (de la jornada): se le pone la fecha exacta para ordenar (sin hora fijada no se podía ordenar y salía el primero)
            if (seen.has(k)) { const d0 = Date.parse(r[3]); if (byK[k] && !byK[k].utc && d0) byK[k].utc = d0; return; }
            seen.add(k);
            const d = new Date(r[3]), ok = !isNaN(d.getTime());
            const tbc = ok && d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
            const sc = r[4];
            const state = sc === "FINISHED" || sc === "AWARDED" ? "final" : sc === "IN_PLAY" || sc === "PAUSED" ? "live" : sc === "POSTPONED" || sc === "SUSPENDED" || sc === "CANCELLED" ? "suspended" : "";
            const w = ok ? wdF.format(d).replace(".", "") : "";
            full.push({ jn: r[0], home: h.n, away: a.n, homeCrest: h.c, awayCrest: a.c, utc: ok ? d.getTime() : 0, tbc,
              day: w ? w.charAt(0).toUpperCase() + w.slice(1) : "", date: ok ? dtF.format(d) : "", time: ok && !tbc ? tmF.format(d) : "",
              live: state ? { state, score: (state === "final" || state === "live") && r[5] != null && r[6] != null ? r[5] + " - " + r[6] : "" } : null });
          });
        }
      } catch (e) {}
      // Un partido suspendido/aplazado no es el "próximo partido": se muestra aparte en el calendario como "Aplazado".
      const upcoming = mine.filter((m) => stOf(m) !== "final" && stOf(m) !== "suspended");
      const postponed = mine.filter((m) => stOf(m) === "suspended");
      const played = mine.filter((m) => stOf(m) === "final");
      const next = upcoming[0] || null;
      const last = played[played.length - 1] || null;
      const squad = (all || []).filter((p) => teamCanon(p.team) === tc);
      const frag = document.createDocumentFragment();
      // Cabecera
      const hd = el("div", "eq-hero");
      // Foto del estadio del club como fondo de la cabecera (Wikipedia/Commons; si no hay, queda el fondo de siempre)
      (window.__estP = window.__estP || fetch(API + "/estadios").then((r) => r.json()).catch(() => ({}))).then((E) => {
        const st = E && E[tc];
        if (!st || !st.img) return;
        const im = new Image();
        im.onload = () => {
          hd.style.setProperty("--eq-stadium", 'url("' + st.img + '")');
          hd.classList.add("has-stadium");
          const cr = el("a", "eq-stadium-credit", "Foto: " + st.name + " · Wikimedia Commons");
          cr.href = "https://commons.wikimedia.org/"; cr.target = "_blank"; cr.rel = "noopener";
          cr.addEventListener("click", (ev) => ev.stopPropagation());
          hd.appendChild(cr);
        };
        im.src = st.img;
      });
      // El logo de Futmondo es de solo 64 px y se ve borroso en grande: se usa el escudo de la fuente de partidos (football-data, nítido) si lo hay.
      let hiCrest = "";
      for (let q = 0; q < mine.length && !hiCrest; q++) hiCrest = (teamCanon(mine[q].home) === tc ? mine[q].homeCrest : mine[q].awayCrest) || "";
      // football-data también ofrece el escudo en vectorial (.svg): nítido a cualquier tamaño.
      const crestSvg = /crests\.football-data\.org\/.+\.png$/i.test(hiCrest) && !/\/(84|560|5335)\.png$/.test(hiCrest) ? hiCrest.replace(/\.png$/i, ".svg") : "";
      const crestSrc = crestSvg || hiCrest || team.logo;
      if (crestSrc) { const bg = el("img", "eq-hero-bg"); bg.src = crestSrc; bg.alt = ""; hd.appendChild(bg); }
      if (crestSrc) { const im = el("img", "eq-crest"); im.src = crestSrc; im.alt = ""; let tried = 0; im.addEventListener("error", () => { tried++; if (tried === 1 && hiCrest && im.src !== hiCrest) im.src = hiCrest; else if (team.logo && im.src !== team.logo) im.src = team.logo; }); hd.appendChild(im); }
      const ht = el("div", "eq-htxt");
      ht.appendChild(el("h2", "eq-h1", team.name));
      const fx = eqFacts(tc);
      if (next) {
        const home = teamCanon(next.home) === tc;
        const rival = home ? next.away : next.home;
        const rcrest = home ? next.awayCrest : next.homeCrest;
        const liveNow = stOf(next) === "live";
        const nx = el("a", "eq-ticket" + (liveNow ? " live" : ""));
        nx.href = "/fantasy/guiafantasy/partido/" + matchSlug(next.home, next.away) + "?j=" + next.jn;
        const tk = el("div", "eq-tk-top");
        tk.appendChild(el("span", "eq-tk-k", (liveNow ? "En juego · " : "Próximo · ") + "J" + next.jn));
        tk.appendChild(el("span", "eq-tk-ha", home ? "En casa" : "Fuera"));
        nx.appendChild(tk);
        const vs = el("div", "eq-tk-vs");
        const mkSide = (nm, cr) => { const d = el("div", "eq-tk-side"); if (cr) { const im = el("img"); im.src = cr; im.alt = ""; d.appendChild(im); } d.appendChild(el("b", null, nm)); return d; };
        const myCrest = home ? next.homeCrest : next.awayCrest;
        vs.appendChild(mkSide(team.name, myCrest || crestSrc));
        vs.appendChild(el("span", "eq-tk-x", "vs"));
        vs.appendChild(mkSide(rival, rcrest));
        nx.appendChild(vs);
        const ft = el("div", "eq-tk-foot");
        const dd = [next.day, next.date].filter(Boolean).join(" ");
        const when = el("div", "eq-tk-when");
        if (dd) when.appendChild(icoTxt("cal", dd));
        if (next.time) when.appendChild(icoTxt("clock", next.time));
        ft.appendChild(when);
        const go = el("span", "eq-tk-go"); go.appendChild(document.createTextNode(liveNow ? "Ver en directo" : "Ver alineación probable")); go.appendChild(ico("arrow")); ft.appendChild(go);
        nx.appendChild(ft);
        ht.appendChild(nx);
        // (05/12/2026) Sin acceso al «Cara a cara»: salía de FotMob, que nos bloquea.
      }
      hd.appendChild(ht);
      frag.appendChild(hd);
      // Situación en la clasificación de LaLiga (resultados reales terminados)
      const tbSec = el("section", "eq-sec eq-tabla");
      frag.appendChild(tbSec);
      (async () => {
        try {
          const r = await (await fetch(API + "/tabla")).json();
          const T = (r && r.teams) || [];
          const i = T.findIndex((t) => teamCanon(t.name) === tc);
          if (i < 0) { tbSec.remove(); return; }
          const hh = el("div", "eq-sech"); hh.appendChild(el("h3", null, "Clasificación · LaLiga")); tbSec.appendChild(hh);
          const tb = el("div", "lv-table");
          const hd = el("div", "lv-trow lv-thead");
          ["#", "Equipo", "J", "G", "E", "P", "+/-", "DG", "PTS"].forEach((h, k) => hd.appendChild(el("span", k === 1 ? "lv-tn" : "", h)));
          tb.appendChild(hd);
          T.forEach((x, k) => {
            const r = el("div", "lv-trow" + (k === i ? " me" : ""));
            const pos = el("span", "lv-tp", String(x.pos)); if (x.q) pos.style.setProperty("box-shadow", "inset 3px 0 0 " + x.q);
            r.appendChild(pos);
            const tn = el("span", "lv-tn");
            const lg = x.id ? "https://images.fotmob.com/image_resources/logo/teamlogo/" + x.id + ".png" : clubLogo(x.name, "");
            if (lg) { const ci = el("img"); ci.alt = ""; ci.loading = "lazy"; ci.src = lg; tn.appendChild(ci); }
            tn.appendChild(el("em", null, x.name));
            if (k !== i) clubLink(tn, x.name);
            r.appendChild(tn);
            [x.pj, x.w, x.d, x.l, x.gf, x.dg, x.pts].forEach((v, m) => r.appendChild(el("span", m === 6 ? "lv-pts" : "", String(v))));
            tb.appendChild(r);
          });
          tbSec.appendChild(tb);
          tbSec.appendChild(el("div", "eq-tb-src", "Clasificación: FotMob"));
        } catch (e) { tbSec.remove(); }
      })();
      let stx0 = null;
      if (fx.n) {
        const stx = el("div", "eq-stats");
        [[eqMoney(fx.val), "valor plantilla", "", false], [String(fx.racha), "en racha ›", fx.racha ? "up" : "", true]].forEach((x) => {
          const go = x[3] && fx.racha > 0 && squad[0];
          const c = el(go ? "button" : "div", "eq-stat " + x[2] + (go ? " eq-stat-go" : ""));
          c.appendChild(el("b", null, x[0])); c.appendChild(el("small", null, go ? x[1] : x[1].replace(" ›", "")));
          if (go) {
            c.type = "button";
            c.title = "Ver los jugadores en racha de este equipo";
            c.addEventListener("click", () => {
              try { sessionStorage.setItem("pltState", JSON.stringify({ c: squad[0].team, p: "", s: "rise", d: -1, per: "chg7", n: 40 })); } catch (e) {}
              location.href = "/fantasy/guiafantasy/mercado";
            });
          }
          stx.appendChild(c);
        });
        stx0 = stx;
      }
      // Alineación (probable / confirmada) del próximo partido, con el banquillo aparte
      if (next) {
        const sec = el("section", "eq-sec");
        const isHome = teamCanon(next.home) === tc;
        const name = isHome ? next.home : next.away;
        const crest = isHome ? next.homeCrest : next.awayCrest;
        const sub = isHome ? "vs " + next.away : "en " + next.home;
        const link = el("a", "eq-more", "Ver partido →");
        link.href = "/fantasy/guiafantasy/partido/" + matchSlug(next.home, next.away) + "?j=" + next.jn;
        if (stOf(next) === "live") {
          const h = el("div", "eq-sech"); h.appendChild(el("h3", null, "Partido en juego"));
          sec.appendChild(h);
        } else {
          sec.appendChild(Object.assign(document.createElement("div"), { className: "mpage-skel", innerHTML: '<i class="h"></i>' }));
          (async () => {
          let side = null, kind = "", ff = null, conf = null, benchEl = null;
          try {
            const c = await (await fetch(API + "/alineaciones-confirmadas?jornada=" + next.jn, { cache: "no-store" })).json();
            const cm = findXiMatch((c && c.matches) || [], next.home, next.away);
            if (cm) conf = cm[isHome ? "home" : "away"];
          } catch (e) {}
          try {
            const o = await (await fetch(API + "/once?home=" + encodeURIComponent(next.home) + "&away=" + encodeURIComponent(next.away) + "&jornada=" + next.jn)).json();
            if (o && o.home && ((o.home.starters || []).length || (o.away.starters || []).length || (o.home.bench || []).length || (o.away.bench || []).length)) ff = o[isHome ? "home" : "away"];
            else if (o && o[isHome ? "home" : "away"] && o[isHome ? "home" : "away"].antes) ff = o[isHome ? "home" : "away"];
          } catch (e) {}
          const sure = (o) => o && o.starters && o.starters.length >= 10 && o.starters.every((p) => p.prob === 100);
          if (conf) { side = conf; kind = "confirmada"; } else if (ff && (ff.starters || []).length) { side = ff; kind = sure(ff) && !(kickoffMs(next) && kickoffMs(next) - Date.now() > 3 * 3600 * 1000) ? "confirmada" : "probable"; }
          sec.replaceChildren();
          const h = el("div", "eq-sech");
          h.appendChild(el("h3", null, side ? (kind === "confirmada" ? "Alineación confirmada" : "Alineación probable") : "Alineación"));
          sec.appendChild(h);
          if (side && window.EduAlineacion) {
            const wrap = el("div", "alin-pitches mpage-xipitches eq-pitch");
            let bn = (kind === "confirmada" ? (ff && ff.bench) : (side && side.bench)) || [];
            if (kind === "confirmada") {
              const fbn = await fmBenchFor(next, next.jn);
              if (fbn) { const x = fbn[isHome ? "home" : "away"]; if (x && x.length) bn = x; }
              wrap.appendChild(mpNewCard(side, name, crest, sub, "confirmed", xiPhotoMap(ff), []));
            } else wrap.appendChild(window.EduAlineacion.card(side, name, crest, sub, all, "probable", []));
            benchEl = bn.length && window.EduAlineacion.bench ? window.EduAlineacion.bench(bn, name, all, kind === "confirmada" ? "confirmed" : "probable") : null;
            sec.appendChild(wrap);
            if (benchEl) sec.appendChild(benchEl);
          } else {
            sec.appendChild(el("p", "muted small", ff && ff.antes ? antesTxt(name, ff.antes) : "Aún no hay alineación publicada para este partido."));
          }
          })().catch(() => {});
        }
        frag.appendChild(sec);
      }
      // Calendario
      const cal = el("section", "eq-sec");
      cal.appendChild(el("div", "eq-sech")).appendChild(el("h3", null, "Calendario"));
      const rows = el("div", "eq-cal");
      // Todos los partidos del club: jugados (los últimos 3 a la vista, el resto se abre con un botón), en juego, aplazados y próximos
      const tOf = (m) => m.utc || kickoffMs(m) || 0;
      const nowMs = Date.now();
      const isPast = (m) => { const s2 = stOf(m); if (s2 === "final") return true; if (s2) return false; const t = tOf(m); return !!t && t < nowMs - 3 * 3600 * 1000; };
      const byT = (a, b) => (tOf(a) - tOf(b)) || (a.jn - b.jn);
      const fPlayed = full.filter(isPast).sort(byT);
      const fLive = full.filter((m) => stOf(m) === "live");
      const fPost = full.filter((m) => stOf(m) === "suspended").sort((a, b) => a.jn - b.jn);
      const fNext = full.filter((m) => !isPast(m) && !stOf(m)).sort(byT); // por fecha: un adelantado (J23 el 2/12) va antes que la J15
      // Fila de partido al estilo de las apps de resultados: local · escudo · hora o resultado · escudo · visitante
      const mkRow = (m) => {
        const home = teamCanon(m.home) === tc;
        const st = stOf(m);
        let outc = "";
        if (st === "final") { const mm = String((m.live && m.live.score) || "").match(/(\d+)\D+(\d+)/); if (mm) { const gh = +mm[1], ga = +mm[2], mine2 = home ? gh - ga : ga - gh; outc = mine2 > 0 ? " win" : mine2 < 0 ? " loss" : " draw"; } }
        const a = el("a", "eq-fx" + (st === "final" ? " fin" + outc : st === "live" ? " live" : ""));
        a.href = "/fantasy/guiafantasy/partido/" + matchSlug(m.home, m.away) + "?j=" + m.jn;
        const sc = (m.live && m.live.score) || "";
        const jugado = (st === "final" || st === "live") && sc;
        const fecha = m.tbc ? "" : [m.day, m.date].filter(Boolean).join(" ");
        a.appendChild(el("span", "eq-fx-top", "J" + m.jn + (m.adelantado ? " adelantada" : "") + (fecha ? " · " + fecha : "")));
        const crest = (u) => { const c = el("img"); c.src = u || ""; c.alt = ""; c.loading = "lazy"; c.width = 26; c.height = 26; return c; };
        a.appendChild(el("span", "eq-fx-t h" + (home ? " me" : ""), m.home));
        a.appendChild(crest(m.homeCrest));
        const mid = el("span", "eq-fx-mid" + (jugado ? " sc" : ""), st === "suspended" ? "Aplazado" : jugado ? String(sc).replace(/\s*-\s*/, " - ") : m.tbc ? "Por confirmar" : (m.time || "—"));
        if (st === "live") mid.title = "En juego";
        a.appendChild(mid);
        a.appendChild(crest(m.awayCrest));
        a.appendChild(el("span", "eq-fx-t a" + (!home ? " me" : ""), m.away));
        return a;
      };
      if (fPlayed.length) {
        const oldN = Math.max(0, fPlayed.length - 2);
        rows.appendChild(el("div", "eq-calcap", "Jugados"));
        let btn = null;
        const olds = [];
        if (oldN) {
          btn = el("button", "eq-calmore", eqSq.calOld ? "Ocultar anteriores" : "Ver " + oldN + " anteriores");
          btn.type = "button";
          rows.appendChild(btn);
        }
        fPlayed.forEach((m, idx) => { const r = mkRow(m); if (idx < oldN) { r.classList.add("eq-old"); if (!eqSq.calOld) r.classList.add("hidden"); olds.push(r); } rows.appendChild(r); });
        if (btn) btn.addEventListener("click", () => { eqSq.calOld = !eqSq.calOld; olds.forEach((r) => r.classList.toggle("hidden", !eqSq.calOld)); btn.textContent = eqSq.calOld ? "Ocultar anteriores" : "Ver " + oldN + " anteriores"; });
      }
      fLive.forEach((m) => rows.appendChild(mkRow(m)));
      if (fPost.length || fNext.length) rows.appendChild(el("div", "eq-calcap", "Próximos partidos"));
      fPost.forEach((m) => rows.appendChild(mkRow(m)));
      {
        const NV = 4, restN = Math.max(0, fNext.length - NV), rest = [];
        fNext.forEach((m, idx) => { const r = mkRow(m); if (idx >= NV) { r.classList.add("eq-old"); if (!eqSq.calAll) r.classList.add("hidden"); rest.push(r); } rows.appendChild(r); });
        if (restN) {
          const b2 = el("button", "eq-calmore", eqSq.calAll ? "Ver menos" : "Ver los " + restN + " restantes");
          b2.type = "button";
          b2.addEventListener("click", () => { eqSq.calAll = !eqSq.calAll; rest.forEach((r) => r.classList.toggle("hidden", !eqSq.calAll)); b2.textContent = eqSq.calAll ? "Ver menos" : "Ver los " + restN + " restantes"; });
          rows.appendChild(b2);
        }
      }
      if (!full.length) rows.appendChild(el("p", "muted small", "Sin partidos por ahora."));
      cal.appendChild(rows);
      frag.appendChild(cal);
      // Plantilla completa por posiciones (cada jugador es una fila entera tocable, con sus puntos de las últimas 5 jornadas)
      const plRow = (p, why) => {
        const r = el("a", "sq3-row");
        r.href = "/jugador/" + encodeURIComponent(p.id) + "/" + nameSlug(p.name);
        r.appendChild(photoImg(p.photo, "sq3-img"));
        const mid = el("div", "sq3-mid");
        const nm = el("div", "sq3-name"); nm.appendChild(el("b", null, p.name));
        const st = statusInfo(p.status); if (st) nm.appendChild(el("span", "sq3-st " + st.cls, p.status === "redcard" ? "Sancionado" : p.status === "doubt" ? "Duda" : "Lesión"));
        mid.appendChild(nm);
        mid.appendChild(el("div", "sq3-sub", [money(p.value) + " €", Number(p.avg) > 0 ? "Media " + Number(p.avg).toFixed(1).replace(".", ",") : "", p.prob != null ? p.prob + "% jugar" : ""].filter(Boolean).join(" · ")));
        if (why) mid.appendChild(el("div", "sq3-why", why));
        const fit = (p.fitness || []).map((x) => Number(x) || 0);
        if (fit.length) {
          const sc = el("div", "sq3-pts");
          const j0 = (Number(p.jornadaFf) || 0) - 1;
          for (let k = fit.length - 1; k >= 0; k--) {
            const idx = fit.length - 1 - k, v = Math.round(fit[idx]);
            const j = jLab(p.team, fit.length, k, j0 > 0 ? j0 : 0);
            const cell = el("span", "sq3-pt " + (v >= 6 ? "hi" : v >= 4 ? "mid" : v > 0 ? "lo" : v < 0 ? "neg" : fitPlayed(p, idx) ? "z0" : "zero"));
            if (j > 0) cell.title = "Jornada " + j;
            cell.appendChild(el("i", null, j > 0 ? "J" + j : ""));
            cell.appendChild(el("b", null, v !== 0 ? String(v) : fitPlayed(p, idx) ? "0" : "–"));
            sc.appendChild(cell);
          }
          mid.appendChild(sc);
        }
        r.appendChild(mid);
        return r;
      };
      const sqS = el("section", "eq-sec sq3");
      sqS.appendChild(el("div", "eq-sech")).appendChild(el("h3", null, "Plantilla"));
      if (stx0) sqS.appendChild(stx0);
      const GR = [["portero", "POR", "Portero"], ["defensa", "DEF", "Defensa"], ["centrocampista", "MC", "Centrocampista"], ["delantero", "DL", "Delantero"]].filter((g) => squad.some((p) => String(p.role || "").toLowerCase() === g[0]));
      if (GR.length && !GR.some((g) => g[0] === eqSq.pos)) eqSq.pos = GR[0][0];
      // Las cuatro líneas a la vista, de delanteros a porteros, con puntos, media y valor en columnas
      const sqRow = (p) => {
        const r = el("div", "sqt-row club-link"); r.setAttribute("role", "link"); try { r.dataset.pid = p.id || ""; } catch (e) {}
        r.addEventListener("click", () => openFicha(p));
        const ph = el("span", "sqt-ph"); ph.appendChild(photoImg(p.photo, "sqt-img"));
        const sti = statusInfo(p.status); if (sti) ph.appendChild(el("i", "sqt-st " + sti.cls, sti.label));
        ph.style.position = "relative"; ph.style.gridRow = "1 / span 2"; ph.style.width = "40px"; ph.style.height = "40px";
        const nm = el("span", "sqt-nm"); nm.appendChild(ph); nm.appendChild(el("b", null, p.name));
        const sub = sti ? (statusLabel(p.status) + (p.estInfo ? " · " + p.estInfo.replace(/\s*Retorno estimado:.*$/i, "") : "")) : (p.toc ? "Tocado" : "");
        if (sub) nm.appendChild(el("small", sti && sti.cls === "st-doubt" || (!sti && p.toc) ? "w" : "b", sub));
        r.appendChild(nm);
        r.appendChild(el("span", "sqt-n pts", String(Math.round(Number(p.points) || 0))));
        r.appendChild(el("span", "sqt-n", p.matches ? String(Number(p.avg || 0).toFixed(1)).replace(".", ",") : "—"));
        r.appendChild(el("span", "sqt-n val", eqMoney(p.value)));
        return r;
      };
      const ORD = ["delantero", "centrocampista", "defensa", "portero"], PLUR = { delantero: "Delanteros", centrocampista: "Centrocampistas", defensa: "Defensas", portero: "Porteros" };
      const lst = el("div", "sqt");
      const paintSq = () => {
        lst.replaceChildren();
        ORD.forEach((ro) => {
          const g = GR.find((x) => x[0] === ro); if (!g) return;
          const ps = squad.filter((p) => String(p.role || "").toLowerCase() === ro).sort((x, y) => (Number(y.points) || 0) - (Number(x.points) || 0));
          const h = el("div", "sqt-h");
          const tt = el("span", "sqt-tt"); tt.appendChild(el("i", "sq4-" + g[1], g[1])); tt.appendChild(el("b", null, PLUR[ro])); tt.appendChild(el("small", null, String(ps.length)));
          h.appendChild(tt); h.appendChild(el("span", "sqt-c", "Pts")); h.appendChild(el("span", "sqt-c", "Media")); h.appendChild(el("span", "sqt-c val", "Valor"));
          lst.appendChild(h);
          ps.forEach((p) => lst.appendChild(sqRow(p)));
        });
      };
      sqS.appendChild(lst);
      if (!squad.length) sqS.appendChild(el("p", "muted small", "Plantilla no disponible ahora mismo."));
      else paintSq();
      frag.appendChild(sqS);
      // Jugadores en racha (3 partidos seguidos puntuando)
      try {
        const hot = squad.filter((p) => { const f = (p.fitness || []).slice(-3); return f.length === 3 && f.every((x) => Number(x) > 0); })
          .sort((x, y) => { const m = (p) => (p.fitness || []).slice(-3).reduce((a, v) => a + Number(v), 0); return m(y) - m(x); });
        const rs = el("section", "eq-sec sq3");
        rs.appendChild(el("div", "eq-sech")).appendChild(el("h3", null, "🔥 Jugadores en racha"));
        if (!hot.length) rs.appendChild(el("p", "muted small", "Ningún jugador del club lleva 3 partidos seguidos puntuando."));
        hot.slice(0, 5).forEach((p) => {
          const l3 = (p.fitness || []).slice(-3).map((x) => Math.round(Number(x)));
          const tot = l3.reduce((a, v) => a + v, 0);
          rs.appendChild(plRow(p, "🔥 3 partidos seguidos puntuando: " + l3.join(" + ") + " = " + tot + " pts"));
        });
        frag.appendChild(rs);
      } catch (e) {}
      // Pinta en el sitio (sin mover el scroll)
      const y = window.scrollY;
      body.innerHTML = "";
      body.appendChild(frag);
      window.scrollTo(0, y);
      return !!next && stOf(next) === "live";
    };
    let swrT = null;
    const onSwr = (ev) => {
      if (!document.body.contains(box)) { document.removeEventListener("cx:swr", onSwr); return; }
      const u = (ev.detail && ev.detail.url) || "";
      if (!/mercado|jornada|\/once|alineaciones-confirmadas|equipos/.test(u)) return;
      clearTimeout(swrT);
      swrT = setTimeout(() => { if (document.body.contains(box)) run(false).catch(() => {}); }, 300);
    };
    document.addEventListener("cx:swr", onSwr);
    try {
      const live = await run(true);
      timer = setInterval(() => {
        if (!document.body.contains(box)) { clearInterval(timer); return; }
        if (!document.hidden) run(false).catch(() => {});
      }, live ? 60000 : 300000);
    } catch (e) { body.innerHTML = '<p class="muted small">No se pudo cargar el equipo.</p>'; }
  }

  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => { if (document.querySelector(".eq-page, .mpage, .playerpage, .livepage")) { location.href = t.dataset.tab === "inicio" ? "/fantasy/" : "/fantasy/guiafantasy/" + (t.dataset.tab === "plantillas" ? "mercado" : t.dataset.tab); return; } switchTab(t.dataset.tab); }));
  setupMoreMenu();
  // Barra de cristal: son enlaces normales; en la Guía se cambia de pestaña sin recargar.
  // En las páginas de dentro (equipo, partido, jugador, directo) se navega como un enlace.
  document.querySelectorAll(".gd [data-tab], .mk-seg [data-tab]").forEach((a) => a.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    if (document.querySelector(".eq-page, .mpage, .playerpage, .livepage")) return;
    e.preventDefault();
    const fuera = a.closest(".gd") && currentTab !== a.dataset.tab;
    switchTab(a.dataset.tab);
    if (fuera) { try { window.scrollTo(0, 0); } catch (er) {} }
  }));
  // Enlace «Administrador» en el menú Más: solo lo ve el administrador (comprobado en el servidor)
  try { fetch(API + "/me", { cache: "no-store", credentials: "same-origin" }).then((r) => r.json()).then((d) => { if (d && d.admin) ["cxAdminLink"].forEach(function (x) { var a = $(x); if (a) a.classList.remove("hidden"); }); }).catch(() => {}); } catch (e) {}
  let pltInit = false, pltRetry = 0, pltClub = "", pltPos = "", pltSort = "points", pltPeriod = "chg7", pltDir = -1, pltShown = 40, pltPlayers = [], pltMin = "";
  let rtbInit = false, rtbPos = "", rtbMin = 0, rtbMax = Infinity, rtbShown = 40, rtbOwn = "libres";
  // En la ficha de jugador esto (14 peticiones de jornadas) se pide DESPUÉS de pintar, para no frenar la carga.
  if (!/\/jugador(?:es)?\/[a-z0-9]{6,40}/i.test(location.pathname)) ensurePlayedJ();
  (function restoreTab() {
    try { const pd = location.pathname.match(/\/guiafantasy\/directo\/([a-z0-9-]+)/); if (pd) { renderLivePage(pd[1]); return; } } catch (e) {}
    try { const pm = location.pathname.match(/\/guiafantasy\/partido\/([a-z0-9-]+)/); if (pm) { renderMatchPage(pm[1]); return; } } catch (e) {}
    try { const pe = location.pathname.match(/^\/equipos\/([a-z0-9-]+)/); if (pe) { renderTeamPage(pe[1]); return; } if (/^\/equipos\/?$/.test(location.pathname)) { renderTeamsIndex(); return; } } catch (e) {}
    try { const pj = location.pathname.match(/\/jugador(?:es)?\/([a-z0-9]{6,40})/i); if (pj) { renderPlayerPage(pj[1]); return; } } catch (e) {}
    try {
      const pn = location.pathname.match(/\/guiafantasy\/noticias\/([^/?#]+)/);
      if (pn) {
        const keep = location.pathname;
        switchTab("noticias", true);
        try { history.replaceState({ tab: "noticias", news: pn[1] }, "", keep); } catch (e) {}
        openNoticiaInline(slugToUrl(pn[1]), "", true);
        try { loadNoticias(); } catch (e) {}
        return;
      }
    } catch (e) {}
    let name = "";
    try {
      const m = location.pathname.match(/\/guiafantasy\/(inicio|mercado|actualizaciones|noticias|analiza|clausulazos|rentables|calendario|comparador|plantillas)/);
      if (m) name = m[1];
    } catch (e) {}
    if (!name && /^\/fantasy\/?(index\.html)?$/.test(location.pathname)) name = "inicio";
    if (!name) { try { name = sessionStorage.getItem("merc_tab") || ""; } catch (e) {} }
    if (name === "mercado") name = "plantillas";
    if (!name || !$("tab-" + name)) name = "inicio";
    switchTab(name, true);
  })();
  document.querySelectorAll(".merc-segbtn").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".merc-segbtn").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    sortMode = b.dataset.sort;
    shown = 18;
    renderGrid();
  }));
  let anImg = null;
  function miniMd(t) {
    return String(t || "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/^#{1,6}\s*(.+)$/gm, "<strong>$1</strong>")
      .replace(/^\s*[-*]\s+/gm, "• ")
      .split(/\n+/).filter((x) => x.trim()).map((ln) => "<p>" + ln.trim() + "</p>").join("");
  }

  let anData = null, anStale = false, anDrag = null;
  const PICK_RECENT_KEY = "gf:cmp:recent:v1";
  // Siempre de más a menos valor (Futmondo); sin valor, al final
  const pickByValue = (x, y) => (Number(y.value) || 0) - (Number(x.value) || 0) || String(x.name).localeCompare(String(y.name), "es");
  function pickGroups(q) {
    q = stripAccents(String(q || "").trim());
    if (q) {
      // Cada palabra escrita debe aparecer en el nombre o el club, en cualquier orden ("yamal lamine" también vale).
      // Primero los que coinciden por nombre, después los que solo coinciden por club.
      const toks = q.toLowerCase().split(/\s+/).filter(Boolean);
      const nm = (p) => stripAccents(p.name || "").toLowerCase(), tm = (p) => stripAccents(p.team || "").toLowerCase();
      const byName = [], byTeam = [];
      all.forEach((p) => {
        const n = nm(p), t = tm(p);
        if (toks.every((w) => n.includes(w))) byName.push(p);
        else if (toks.every((w) => n.includes(w) || t.includes(w))) byTeam.push(p);
      });
      return [[null, byName.sort(pickByValue).concat(byTeam.sort(pickByValue))]];
    }
    let rec = [];
    try { rec = JSON.parse(localStorage.getItem(PICK_RECENT_KEY) || "[]"); } catch (e) {}
    const recP = rec.map((id) => all.find((p) => String(p.id) === String(id))).filter(Boolean);
    const ids = new Set(recP.map((p) => String(p.id)));
    const top = all.filter((p) => !ids.has(String(p.id))).sort(pickByValue);
    const g = [];
    if (recP.length) g.push(["Elegidos antes", recP]);
    g.push(["Más valiosos", top]);
    return g;
  }
  function pickRowEl(p, cb) {
    const row = el("button", "pk-row"); row.type = "button";
    const ph = el("span", "pk-photo"); ph.appendChild(photoImg(p.photo));
    const cr = cmpCrest(p, "pk-crest"); if (cr) ph.appendChild(cr);
    row.appendChild(ph);
    // Solo lo esencial: foto + escudo, nombre, posición y valor (nada de puntos ni medias)
    const bb = el("span", "pk-body");
    bb.appendChild(el("span", "pk-name", p.name));
    const tl = el("span", "pk-sub");
    const rbp = roleBadge(p.role);
    if (rbp) tl.appendChild(el("span", "pk-pos posb posb-" + posCls(p.role), rbp));
    bb.appendChild(tl);
    row.appendChild(bb);
    const rg = el("span", "pk-right");
    rg.appendChild(el("span", "pk-val", money(p.value) + " €"));
    row.appendChild(rg);
    row.addEventListener("click", () => {
      try { const r = JSON.parse(localStorage.getItem(PICK_RECENT_KEY) || "[]").filter((x) => String(x) !== String(p.id)); r.unshift(String(p.id)); localStorage.setItem(PICK_RECENT_KEY, JSON.stringify(r.slice(0, 8))); } catch (e) {}
      cb(p);
    });
    return row;
  }
  function pickFill(list, q, cb, st) {
    st = st || {};
    list.innerHTML = "";
    const again = () => pickFill(list, q, cb, st);
    const hasQ = !!String(q || "").trim();
    if (!hasQ && st.mode === "clubs") {
      const back0 = el("button", "pk-back", "‹ Jugadores"); back0.type = "button";
      back0.addEventListener("click", () => { st.mode = null; again(); });
      list.appendChild(back0);
      list.appendChild(el("div", "pk-head", "Elige un club"));
      const seen = {}, cl = [];
      all.forEach((p) => { if (p.team && !seen[p.team]) { seen[p.team] = 1; cl.push(p); } });
      cl.sort((x, y) => String(x.team).localeCompare(String(y.team), "es"));
      const grid = el("div", "pk-clubs");
      cl.forEach((p) => {
        const b = el("button", "pk-club"); b.type = "button";
        const cr = cmpCrest(p, "pk-club-img"); if (cr) b.appendChild(cr);
        b.appendChild(el("span", null, p.team));
        b.addEventListener("click", () => { st.club = p.team; st.mode = "club"; again(); });
        grid.appendChild(b);
      });
      list.appendChild(grid);
      return;
    }
    if (!hasQ && st.mode === "club" && st.club) {
      const back = el("button", "pk-back", "‹ Clubes"); back.type = "button";
      back.addEventListener("click", () => { st.mode = "clubs"; again(); });
      list.appendChild(back);
      list.appendChild(el("div", "pk-head", st.club));
      const pl = all.filter((p) => p.team === st.club).sort(pickByValue);
      pl.forEach((p) => list.appendChild(pickRowEl(p, cb)));
      if (!pl.length) list.appendChild(el("p", "pk-empty", "Sin jugadores"));
      return;
    }
    if (!hasQ) {
      const bc = el("button", "pk-byclub", "🛡 Elegir por club"); bc.type = "button";
      bc.addEventListener("click", () => { st.mode = "clubs"; again(); });
      list.appendChild(bc);
    }
    const groups = pickGroups(q);
    let n = 0;
    groups.forEach(([gt, gl]) => {
      if (!gl.length) return;
      if (gt) list.appendChild(el("div", "pk-head", gt));
      gl.slice(0, 40).forEach((p) => { n++; list.appendChild(pickRowEl(p, cb)); });
    });
    if (!n) list.appendChild(el("p", "pk-empty", "Sin resultados"));
  }
  function openPicker(title, cb) {
    const root = el("div", "pk");
    root.appendChild(el("h2", "pk-title", title || "Elegir jugador"));
    const inp = el("input", "pk-search"); inp.type = "search"; inp.placeholder = "Buscar jugador por nombre…"; inp.autocomplete = "off";
    root.appendChild(inp);
    const list = el("div", "pk-list");
    root.appendChild(list);
    const pick = (p) => { cb(p); closeModal(); };
    const st = {};
    inp.addEventListener("input", () => { st.mode = null; pickFill(list, inp.value, pick, st); });
    showModal(root);
    pickFill(list, "", pick, st);
    inp.focus();
  }
  function toPlayer(pl, pos) {
    return {
      nombre: pl.name, pos: roleBadge(pl.role) || pos || "", equipo: pl.team || "",
      estado: statusLabel(pl.status), puntos: pl.points, valor: pl.value,
      fitness: pl.fitness || [], photo: pl.photo || "", casa: null, rival: "",
    };
  }
  function applyPlayer(target, pl) {
    Object.assign(target, toPlayer(pl, target.pos));
    anStale = true;
    renderAnalisis(anData);
  }
  function addPlayer(tipo, pl) {
    if (!anData) return;
    const arr = tipo === "suplente" ? (anData.suplentes = anData.suplentes || []) : (anData.titulares = anData.titulares || []);
    arr.push(toPlayer(pl));
    anStale = true;
    renderAnalisis(anData);
  }
  function flatPlayers(d) {
    const out = [];
    (d.titulares || []).forEach((p) => out.push({ nombre: p.nombre, pos: p.pos, tipo: "titular" }));
    (d.suplentes || []).forEach((p) => out.push({ nombre: p.nombre, pos: p.pos, tipo: "suplente" }));
    return out;
  }
  async function reanalizar() {
    if (!anData) return;
    const d = await runAnaliza({ jugadores: flatPlayers(anData) }, "Reanalizando…");
    if (d) { anStale = false; renderAnalisis(d); }
  }
  // Análisis en segundo plano: el servidor sigue trabajando aunque salgas de
  // la app; al volver se recoge el resultado (anJobPending en localStorage).
  let anPollT = null, anT0 = 0;
  function anStopPoll() { if (anPollT) { clearTimeout(anPollT); anPollT = null; } }
  function anShowRunning(prefijo) {
    const s = Math.round((Date.now() - anT0) / 1000); const m = $("anMsg");
    if (m) m.textContent = "🧠 " + prefijo + " " + s + " s · puedes salirte, seguirá trabajando y lo verás al volver";
  }
  function anPoll(prefijo, onDone) {
    anStopPoll();
    const tick = async () => {
      anShowRunning(prefijo);
      let j = null;
      try { const r = await fetch(API + "/analiza-estado", { cache: "no-store" }); j = await r.json(); } catch (e) { anPollT = setTimeout(tick, 3000); return; }
      if (j && j.status === "running") { anPollT = setTimeout(tick, 2500); return; }
      anStopPoll();
      try { localStorage.removeItem("anJobPending"); } catch (e) {}
      onDone(j);
    };
    tick();
  }
  // Mensaje de "Analiza tu equipo": si hace falta iniciar sesión, se pone el formulario ahí mismo (sin ir a otra página)
  function anMsgSet(m, text) {
    if (!m) return;
    m.textContent = text;
    if (!/inicia\s+sesi/i.test(String(text || ""))) return;
    const f = el("div", "an-login");
    const nm = el("input"); nm.placeholder = "Tu nombre"; nm.maxLength = 24; nm.autocomplete = "username";
    const pin = el("input"); pin.type = "password"; pin.inputMode = "numeric"; pin.placeholder = "Tu código"; pin.maxLength = 6; pin.autocomplete = "current-password";
    const b = el("button", "btn-primary an-login-b", "Iniciar sesión"); b.type = "button";
    const er = el("p", "error an-login-e");
    const go = async () => {
      er.textContent = ""; b.disabled = true;
      try {
        const res = await fetch(API + "/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nombre: nm.value, pin: pin.value }) });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "No se pudo iniciar sesión");
        f.replaceChildren(); const ok = el("p", "an-login-ok", "✓ Sesión iniciada correctamente"); f.appendChild(ok); m.firstChild && (m.firstChild.textContent = "");
        setTimeout(() => location.reload(), 1200);
      } catch (e) { er.textContent = e.message; b.disabled = false; }
    };
    b.addEventListener("click", go);
    pin.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    f.appendChild(nm); f.appendChild(pin); f.appendChild(b); f.appendChild(er);
    m.appendChild(f);
  }
  async function runAnaliza(payload, prefijo) {
    anT0 = Date.now();
    anShowRunning(prefijo);
    const timer = setInterval(() => anShowRunning(prefijo), 1000);
    try {
      const r = await fetch(API + "/analiza?bg=1", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const d = await r.json().catch(() => ({}));
      clearInterval(timer);
      if (r.status === 200 && d.status === "done") {
        try { localStorage.setItem("anJobSeen", String(d.job)); localStorage.removeItem("anJobPending"); } catch (e) {}
        $("anMsg").textContent = "✅ Analizado en " + ((Date.now() - anT0) / 1000).toFixed(1).replace(".", ",") + " s";
        return d.data;
      }
      anMsgSet($("anMsg"), d.error || "No se pudo analizar.");
      return null;
    } catch (e) {
      // Se cortó la conexión (p. ej. saliste de la app): el servidor sigue trabajando; se recoge el resultado.
      clearInterval(timer);
      try { localStorage.setItem("anJobPending", String(Date.now())); } catch (e2) {}
      return await new Promise((resolve) => {
        anPoll(prefijo, (j) => {
          if (j && j.status === "done") { try { localStorage.setItem("anJobSeen", String(j.id)); } catch (e2) {} $("anMsg").textContent = "✅ Análisis recuperado"; resolve(j.data); }
          else { anMsgSet($("anMsg"), (j && j.error) || "No se pudo analizar."); resolve(null); }
        });
      });
    }
  }
  // Al volver a la app: si había un análisis en marcha o terminado sin ver, se recoge.
  async function resumeAnaliza() {
    if (!$("anOut") || anPollT) return;
    let j = null;
    try { const r = await fetch(API + "/analiza-estado", { cache: "no-store" }); j = await r.json(); } catch (e) { return; }
    if (!j || j.status === "none") return;
    let seen = ""; try { seen = localStorage.getItem("anJobSeen") || ""; } catch (e) {}
    const finish = (x) => {
      if (x && x.status === "done" && x.data) {
        if (String(x.id) === seen && $("anOut").children.length) return;
        try { localStorage.setItem("anJobSeen", String(x.id)); } catch (e) {}
        const m = $("anMsg"); if (m) m.textContent = "✅ Análisis terminado mientras no estabas";
        anTab = "equipo"; try { localStorage.setItem("merc_antab", "equipo"); } catch (e) {}
        renderAnalisis(x.data);
        anAfterResult();
      } else if (x && x.status === "error") {
        let pend = null; try { pend = localStorage.getItem("anJobPending"); } catch (e) {}
        if (pend) { try { localStorage.removeItem("anJobPending"); } catch (e) {} const m = $("anMsg"); if (m) anMsgSet(m, x.error || "No se pudo analizar."); }
      }
    };
    if (j.status === "running") { anT0 = j.at || Date.now(); anPoll("Analizando…", finish); }
    else finish(j);
  }
  resumeAnaliza();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) resumeAnaliza(); });

  function miniLine(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
  }
  // Busca, entre los jugadores reales que el usuario capturó (titulares +
  // banquillo), aquel al que se refiere un nombre suelto que ha escrito la
  // IA en su texto (p.ej. "Vinícius" o "R. Fernández"), para poder mostrar
  // su foto/escudo en vez de un simple texto. Tolera tildes y nombres
  // parciales, igual que el resto del buscador de jugadores de la web.
  function findRosterPlayer(name, roster) {
    const nk = stripAccents(String(name || "").trim().toLowerCase()).replace(/[^a-z0-9 ]/g, "");
    if (!nk || !roster || !roster.length) return null;
    const words = nk.split(/\s+/).filter(Boolean);
    let best = null, bestScore = 0;
    roster.forEach((p) => {
      const pk = stripAccents(String(p.nombre || "").trim().toLowerCase()).replace(/[^a-z0-9 ]/g, "");
      if (!pk) return;
      const pw = pk.split(/\s+/).filter(Boolean);
      let s = 0;
      if (pk === nk) s = 100;
      else if (pk.indexOf(nk) >= 0 || nk.indexOf(pk) >= 0) s = 60;
      else if (words.some((w) => w.length >= 3 && pw.indexOf(w) >= 0)) s = 40;
      if (s > bestScore) { bestScore = s; best = p; }
    });
    return bestScore >= 40 ? best : null;
  }
  let anPool = [];
  // % de la web (E5 22/11, E7 24/11/2026, decidido por Edu): mitad nuestra E2 y mitad FutbolFantasy si hay su %; de 5 en 5, máx. 95.
  function eWeb(id, f) {
    if (!anProbE || id == null || !anProbE.has(String(id))) return null;
    // E7 (24/11/2026): si FutbolFantasy le da 50 % o más, la mezcla nunca baja de 50
    const e = anProbE.get(String(id)), v = f != null ? (Number(f) >= 50 ? Math.max(50, (e + Number(f)) / 2) : (e + Number(f)) / 2) : e;
    return Math.max(0, Math.min(95, Math.round(v / 5) * 5));
  }
  // Nuestra probabilidad de ser titular (probE) por jugador, de /analitica (onces propios). Se carga una vez.
  let anProbE = null, anProbEPend = false, anProbEP = null;
  function cargarProbE() {
    if (anProbE) return Promise.resolve(anProbE);
    if (anProbEPend) return anProbEP;
    anProbEPend = true;
    anProbEP = fetch(API + "/analitica").then((r) => r.json()).then((a) => {
      const m = new Map();
      Object.values((a && a.onces) || {}).forEach((o) => (o.prob || []).forEach((x) => { if (x && x.id != null && x.p != null) m.set(String(x.id), x.p); }));
      // La E de la web es el modelo E2 cuando existe (21/11/2026)
      Object.values((a && a.onces) || {}).forEach((o) => Object.entries((o && (o.pm6 || o.pm)) || {}).forEach(([id, v]) => { if (v != null) m.set(String(id), v); }));
      if (m.size) { anProbE = m; if (anData && $("anOut") && anTab === "equipo") { const y = window.scrollY; renderAnalisis(anData); window.scrollTo(0, y); } }
    }).catch(() => {}).then(() => { anProbEPend = false; return anProbE; });
    return anProbEP;
  }
  function photoOf(p) {
    try { if (window.EduAlineacion && p) return window.EduAlineacion.photoFor({ name: p.nombre, full: p.nombre, photo: p.photo || "" }, anPool); } catch (e) {}
    return p && p.photo;
  }
  function renderAiText(t, roster) {
    const box = el("div", "an-ai");
    const ICONS = [["ONCE", "⭐"], ["PORTERO", "🧤"], ["DEFENSA", "🛡️"], ["MEDIO", "🎯"], ["DELANTERO", "⚽"], ["CAMBIOS", "🔄"], ["CLAVES", "🔑"], ["MULTIPOSICI", "↔️"], ["AVISO", "⏰"]];
    const iconOf = (title) => { const u = title.toUpperCase(); const f = ICONS.find((x) => u.indexOf(x[0]) === 0); return f ? f[1] : "•"; };
    const isLineup = (title) => /PORTERO|DEFENSA|MEDIO|DELANTERO/i.test(title);
    const isMulti = (title) => /MULTIPOSICI|CLAVES/i.test(title);
    const photoChip = (p) => {
      const c = el("div", "an-pchip");
      const ph = el("div", "an-pchip-photo"); ph.appendChild(photoImg(photoOf(p)));
      c.appendChild(ph);
      c.appendChild(el("div", "an-pchip-name", p.last || p.nombre || ""));
      return c;
    };
    // Fila para "MULTIPOSICIÓN": antes era un párrafo suelto por jugador
    // ("Nombre: en X porque..."); ahora se saca el nombre al principio y se
    // pinta como una fila con foto, igual de "chula" que el resto de
    // secciones, en vez de solo texto corrido.
    const multiRow = (s) => {
      const mm = s.match(/^([^:]+):\s*(.+)$/);
      const row = el("div", "an-mp-row");
      if (mm) {
        const pl = roster && roster.length ? findRosterPlayer(mm[1], roster) : null;
        const ph = el("div", "an-mp-photo"); if (pl) ph.appendChild(photoImg(photoOf(pl))); else ph.textContent = "↔️";
        row.appendChild(ph);
        const txt = el("div", "an-mp-text");
        txt.appendChild(el("div", "an-mp-name", (pl && (pl.last || pl.nombre)) || mm[1].trim()));
        const reason = el("div", "an-mp-reason"); reason.innerHTML = miniLine(mm[2]); txt.appendChild(reason);
        row.appendChild(txt);
      } else {
        const txt = el("div", "an-mp-text"); txt.innerHTML = miniLine(s); row.appendChild(txt);
      }
      return row;
    };
    let body = null, lineup = false, multi = false;
    String(t || "").split(/\n+/).forEach((ln) => {
      const s = ln.trim();
      if (!s) return;
      const m = s.match(/^\*\*(.+?)\*\*:?\s*$/);
      if (m) {
        const title = m[1].replace(/:$/, "");
        const sec = el("div", "an-sec");
        const hd = el("div", "an-sec-head");
        hd.appendChild(el("span", "an-sec-ic", iconOf(title)));
        hd.appendChild(el("span", "an-sec-t", title));
        if (!/^CLAVES/i.test(title)) sec.appendChild(hd);
        lineup = isLineup(title);
        multi = isMulti(title);
        body = el("div", "an-sec-body" + (multi ? " an-sec-body-col" : ""));
        sec.appendChild(body);
        box.appendChild(sec);
      } else if (body) {
        if (lineup) {
          // Siempre en chips con foto, aunque sea UN solo nombre sin comas
          // (p. ej. el portero) — antes solo se activaba con coma y el
          // portero se quedaba como texto plano sin foto.
          s.split(",").map((x) => x.trim()).filter(Boolean).forEach((nm) => {
            const pl = roster && roster.length ? findRosterPlayer(nm, roster) : null;
            if (pl) body.appendChild(photoChip(pl));
            else { const c = el("span", "an-chip"); c.innerHTML = miniLine(nm); body.appendChild(c); }
          });
        } else if (multi) {
          body.appendChild(multiRow(s));
        } else {
          const line = el("div", "an-ai-line"); line.innerHTML = miniLine(s); body.appendChild(line);
        }
      } else {
        const line = el("div", "an-ai-line"); line.innerHTML = miniLine(s); box.appendChild(line);
      }
    });
    return box;
  }
  // "Claves de tu once": una fila por jugador con 2-3 puntos clave. Lo que ya
  // sale en los cuadros de En racha / Irregulares / Dudas (puntuación probable)
  // NO se repite aquí.
  function renderClaves(txt, roster, tits) {
    // Los jugadores los elige la IA (nombres del texto), pero TODO lo que se muestra sale de datos reales y con el mismo patrón.
    const ideal = pickIdealXI(roster);
    const posN = { POR: "portero", DEF: "defensa", CEN: "centrocampista", DEL: "delantero" };
    const slotOf = new Map(ideal ? ideal.slots.map((x) => [x.p, x.pos]) : []);
    const jNext = anData && Number(anData.capJornada) || 0;
    const nf = (x) => (Math.round(x * 10) / 10).toString().replace(".", ",");
    const box = el("div", "an-claves an-claves2");
    const seen = new Set();
    let n = 0;
    // Orden fijo POR → DEF → CEN → DEL (antes salían en el orden que los nombrara la IA)
    const POS_ORDER = { POR: 0, DEF: 1, CEN: 2, DEL: 3 };
    const pendientes = [];
    const tile = (k, big, sub, wide) => {
      const t = el("div", "an-cl-it" + (wide ? " wide" : ""));
      t.appendChild(el("small", null, k));
      const b = el("b", null, big); t.appendChild(b);
      const sp = el("span", null, sub || ""); t.appendChild(sp);
      return { t, b, sp };
    };
    String(txt || "").split(/\n+/).forEach((ln) => {
      const m = ln.trim().match(/^([^:*]{2,40}):\s*(.+)$/);
      if (!m || n >= 5) return;
      const pl = findRosterPlayer(m[1].trim(), roster);
      if (!pl || seen.has(pl)) return;
      seen.add(pl);
      const card = el("div", "an-cl-card");
      const hd = el("div", "an-cl-hd");
      const ph = el("div", "an-cl-ph an-ti-ph"); ph.appendChild(photoImg(photoOf(pl)));
      hd.appendChild(ph);
      const ht = el("div", "an-cl-htx");
      ht.appendChild(el("b", "an-cl-n", pl.nombre || pl.last));
      const chips = el("div", "an-cl-chips");
      const multi = !!(pl.pos2 && pl.pos2 !== pl.pos);
      const placed = multi ? (slotOf.get(pl) || pl.pos) : pl.pos;
      if (placed) {
        const other = multi ? (placed === pl.pos ? pl.pos2 : pl.pos) : "";
        chips.appendChild(el("span", "an-cl-chip pos", multi ? "↔️ Multiposición: colócalo de " + posN[placed] + " (también " + posN[other] + ")" : "📍 Colócalo de " + posN[placed] + " · no tiene otra posición"));
      }
      if (pl.prob != null) chips.appendChild(el("span", "an-cl-chip " + (pl.prob >= 80 ? "ok" : pl.prob >= 50 ? "mid" : "low"), pl.prob + "% de jugar"));
      ht.appendChild(chips);
      hd.appendChild(ht);
      card.appendChild(hd);
      const grid = el("div", "an-cl-grid");
      // Media en la liga + participación (se afina con los minutos reales al cargar su ficha)
      const ss = seasonOf(pl);
      const tm = ss && teamPub(pl.equipo) ? teamPub(pl.equipo) : 0;
      if (ss && Number.isFinite(ss.avg)) grid.appendChild(tile("Media en la liga", nf(ss.avg) + " pts", "por partido jugado").t);
      const part = tile("Participación", ss && ss.n != null ? (tm ? ss.n + " de " + tm : String(ss.n)) : "…", tm && ss && ss.n != null ? (ss.n >= tm ? "ha jugado todos los partidos" : "se ha perdido " + (tm - ss.n)) : "partidos jugados");
      grid.appendChild(part.t);
      const pid = pl.id || (ss && ss.id);
      if (pid) {
        const draw = (j) => {
          const ms = ((j && j.matches) || []).filter((x) => x.finished);
          if (!ms.length || !part.t.isConnected) return;
          const pm = ms.filter((x) => (Number(x.mins) || 0) > 0);
          const miss = ms.length - pm.length;
          part.b.textContent = pm.length + " de " + ms.length;
          const bits = [miss === 0 ? "ha jugado todos los partidos" : "se ha perdido " + miss + (miss === 1 ? " partido" : " partidos")];
          if (pm.length) {
            const avgMin = Math.round(pm.reduce((a, x) => a + Number(x.mins), 0) / pm.length);
            const full = pm.filter((x) => Number(x.mins) >= 60).length, short = pm.filter((x) => Number(x.mins) < 45).length;
            bits.push("juega " + avgMin + " min de media");
            bits.push(full === pm.length ? "siempre más de 60 min" : full + " con 60 min o más" + (short ? " y " + short + " con menos de 45 (rotación o suplente)" : ""));
          }
          part.sp.textContent = bits.join(" · ");
        };
        if (fmCache[pid]) draw(fmCache[pid]);
        else fetch(API + "/jugador?id=" + encodeURIComponent(pid)).then((r) => r.json()).then((j) => { fmCache[pid] = j; draw(j); }).catch(() => {});
      }
      // Próximo partido con el puesto del rival
      if (pl.rival) {
        let when = "";
        if (pl.fecha) { const d = new Date(pl.fecha); if (!isNaN(d)) when = d.toLocaleString("es-ES", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).replace(",", ""); }
        // Casa/fuera, claro y en grande; el rival y su puesto, debajo.
        const venue = pl.casa === true ? "🏠 En casa" : pl.casa === false ? "✈️ Fuera" : "Casa o fuera: sin dato";
        const t = tile("Próximo partido", venue, "", true);
        const paint = () => {
          let rv = "";
          if (pl.rivalPos) {
            const nT = pl.rivalN || 20, rp = pl.rivalPos;
            rv = (rp === nT ? "colista" : rp >= nT - 3 ? "de los últimos" : rp <= 4 ? "de los primeros" : "a mitad de tabla") + " (" + rp + "º, " + pl.rivalPts + " pts)";
            t.t.classList.remove("easy", "hard", "mid");
            if (rp >= nT - 3) t.t.classList.add("easy");
            else if (rp <= 4 || (pl.casa === false && rp <= Math.floor(nT / 2))) t.t.classList.add("hard");
            else t.t.classList.add("mid");
          }
          t.sp.textContent = ["contra " + pl.rival, rv ? "es " + rv : "", jNext ? "J" + jNext : "", when].filter(Boolean).join(" · ");
        };
        paint();
        if (!pl.rivalPos) {
          // análisis guardado sin la posición del rival: se completa con la clasificación actual
          (window.__tablaP = window.__tablaP || fetch(API + "/tabla").then((r) => r.json()).catch(() => null)).then((r) => {
            const T = (r && r.teams) || [];
            const STOP = ["de", "del", "la", "a", "cf", "fc", "club", "sad", "sd", "ud", "rcd", "rc", "balompie", "ca"];
            const tok = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && STOP.indexOf(w) < 0);
            const aw = tok(pl.rival); let best = null, bs = 0;
            T.forEach((x) => { const bw = tok(x.name); const it = aw.filter((w) => bw.indexOf(w) >= 0).length; if (!it) return; const sc = it / (aw.length + bw.length - it); if (sc > bs) { bs = sc; best = x; } });
            if (best && bs >= 0.5) { pl.rivalPos = best.pos; pl.rivalPts = best.pts; pl.rivalPj = best.pj; pl.rivalN = T.length; paint(); }
          });
        }
        grid.appendChild(t.t);
      }
      card.appendChild(grid);
      pendientes.push([POS_ORDER[pl.pos] == null ? 9 : POS_ORDER[pl.pos], card]);
      n++;
    });
    pendientes.sort((a, b) => a[0] - b[0]).forEach((x) => box.appendChild(x[1]));
    return n ? box : null;
  }
  // ---- Once ideal con reglas fijas ----
  // Puntos esperados de un jugador = media de sus últimos partidos (+0,4 si
  // juega en casa, -0,2 fuera) × probabilidad de ser titular. Si está
  // sancionado/lesionado con menos de 10% de jugar, vale 0.
  function expOf(p) {
    const out = (p.san || p.inj || /SANC|LESI/i.test(p.estado || "")) && (p.prob == null || p.prob < 10);
    if (out) return 0;
    const base = Math.max(0, formOf(p).base);
    const prob = p.prob != null ? p.prob : 60;
    return base * prob / 100;
  }
  const IDEAL_FORMS = [[3, 4, 3], [3, 5, 2], [4, 3, 3], [4, 4, 2], [4, 5, 1], [5, 3, 2], [5, 4, 1], [3, 3, 4], [3, 6, 1], [4, 2, 4], [4, 6, 0], [5, 2, 3]];
  function pickIdealXI(players) {
    const multi = players.filter((p) => p.pos2 && p.pos2 !== p.pos && p.pos !== "POR" && p.pos2 !== "POR").slice(0, 6);
    let best = null;
    for (let mask = 0; mask < (1 << multi.length); mask++) {
      const posOf = new Map();
      players.forEach((p) => posOf.set(p, p.pos));
      multi.forEach((p, i) => { if (mask & (1 << i)) posOf.set(p, p.pos2); });
      const by = { POR: [], DEF: [], CEN: [], DEL: [] };
      players.forEach((p) => { const k = posOf.get(p); if (by[k]) by[k].push(p); });
      Object.keys(by).forEach((k) => by[k].sort((a, b) => expOf(b) - expOf(a)));
      if (!by.POR.length) continue;
      IDEAL_FORMS.forEach((f) => {
        if (by.DEF.length < f[0] || by.CEN.length < f[1] || by.DEL.length < f[2]) return;
        const sel = [by.POR[0]].concat(by.DEF.slice(0, f[0]), by.CEN.slice(0, f[1]), by.DEL.slice(0, f[2]));
        const tot = sel.reduce((a, p) => a + expOf(p), 0);
        if (!best || tot > best.total + 1e-9) best = { total: tot, form: f, sel, posOf, by };
      });
    }
    if (!best) return null;
    const slots = best.sel.map((p) => ({ p, pos: best.posOf.get(p) }));
    return { formacion: best.form.join("-"), starters: best.sel, slots, total: best.total, by: best.by, players };
  }
  // Puntuación probable del once: suma de puntos esperados + análisis de racha.
  const f1e = (x) => x.toFixed(1).replace(".", ",");
  function projBox(players, title, versus, opts) {
    opts = opts || {};
    const ps = players.filter(Boolean);
    const f1 = (x) => x.toFixed(0);
    const total = ps.reduce((a, p) => a + expOf(p), 0);
    const best = ps.filter((p) => p.pos === "CEN" || p.pos === "DEL").slice().sort((a, b) => expOf(b) - expOf(a))[0] || ps.filter((p) => p.pos !== "POR")[0] || null;
    let capSel = opts.cap && ps.indexOf(opts.cap) >= 0 ? opts.cap : best;
    const withCap = () => total + (capSel ? expOf(capSel) : 0);
    const box = el("div", "an-proj");
    const top = el("div", "an-proj-top");
    top.appendChild(el("div", "an-proj-k", title));
    const nEl = el("div", "an-proj-n", "~" + f1(withCap()) + " pts");
    top.appendChild(nEl);
    box.appendChild(top);
    let vsEl = null;
    const paintVs = () => {
      if (!vsEl) return;
      const d = withCap() - versus;
      vsEl.textContent = d >= 0.5 ? "▲ +" + f1(d) + " pts más que tu once actual" : d <= -0.5 ? "▼ " + f1(d) + " pts vs tu once actual" : "= igual que tu once actual";
    };
    if (capSel) {
      const cr = el("label", "an-proj-cap");
      cr.appendChild(el("span", null, "👑 Capitán (dobla puntos)"));
      const sel = el("select", "an-proj-sel");
      ps.filter((p) => p.pos !== "POR").forEach((p, i) => {
        const o = el("option", null, p.last || p.nombre); o.value = String(ps.indexOf(p)); if (p === capSel) o.selected = true; sel.appendChild(o);
      });
      sel.addEventListener("change", () => { capSel = ps[Number(sel.value)]; nEl.textContent = "~" + f1(withCap()) + " pts"; paintVs(); });
      cr.appendChild(sel);
      box.appendChild(cr);
    }
    if (versus != null) {
      vsEl = el("div", "an-proj-vs");
      box.appendChild(vsEl);
      paintVs();
    }
    // Reparto de puntos esperados por línea (mismo dato, en mosaico con barra)
    const lines = [["POR", "🧤", "Portero"], ["DEF", "🛡️", "Defensas"], ["CEN", "🎯", "Medios"], ["DEL", "⚽", "Delanteros"]].map((g) => {
      const arr = ps.filter((p) => p.pos === g[0]);
      return { k: g[0], ico: g[1], lab: g[2], v: arr.reduce((a, p) => a + expOf(p), 0), n: arr.length };
    }).filter((x) => x.n);
    const lmax = Math.max(1, ...lines.map((x) => x.v));
    const chips = el("div", "an-lines");
    lines.forEach((x) => {
      const t = el("div", "an-line");
      const hd = el("div", "an-line-h"); hd.appendChild(el("span", null, x.ico + " " + x.lab)); hd.appendChild(el("b", null, f1(x.v)));
      t.appendChild(hd);
      const bar = el("div", "an-line-bar"); const fill = el("i"); fill.style.width = Math.max(6, Math.round((x.v / lmax) * 100)) + "%"; bar.appendChild(fill); t.appendChild(bar);
      chips.appendChild(t);
    });
    box.appendChild(chips);
    const hot = ps.filter((p) => expOf(p) > 0 && formOf(p).trend >= 1.5).sort((a, b) => formOf(b).trend - formOf(a).trend).slice(0, 4);
    const risk = ps.filter((p) => p.prob != null && p.prob < 70).sort((a, b) => a.prob - b.prob).slice(0, 4);
    const f1d = (x) => x.toFixed(1).replace(".", ",");
    // sub(p) → { v: cifra grande, c: qué significa, s: línea pequeña, bar: 0-100 opcional }
    const group = (icon, label, desc, cls, arr, sub) => {
      if (!arr.length) return;
      const g = el("div", "an-tg " + cls);
      const h = el("div", "an-tg-h");
      h.appendChild(el("span", "an-tg-pill", icon + " " + label));
      g.appendChild(h);
      g.appendChild(el("div", "an-tg-d", desc));
      arr.forEach((p) => {
        const it = el("div", "an-ti");
        const ph = el("div", "an-ti-ph"); ph.appendChild(photoImg(photoOf(p))); it.appendChild(ph);
        const tx = el("div", "an-ti-tx");
        const info = sub(p);
        tx.appendChild(el("b", null, p.last || p.nombre));
        if (info.s) tx.appendChild(el("small", null, info.s));
        if (info.bar != null) { const br = el("div", "an-ti-bar"); const fl = el("i"); fl.style.width = Math.max(4, Math.min(100, info.bar)) + "%"; br.appendChild(fl); tx.appendChild(br); }
        it.appendChild(tx);
        const mt = el("div", "an-ti-m"); mt.appendChild(el("b", null, info.v)); mt.appendChild(el("span", null, info.c));
        it.appendChild(mt);
        g.appendChild(it);
      });
      box.appendChild(g);
    };
    if (!opts.noGroups) group("🔥", "En racha", "Llegan en su mejor momento: puntúan más en sus 2 últimos partidos.", "hot", hot, (p) => { const fo = formOf(p); return { v: "▲ " + f1d(fo.rec), c: "pts de media (últimos 2)", s: fo.season ? "Media de la temporada: " + f1d(fo.season.avg) + " pts (" + fo.season.n + " partidos)" : "Media al jugar (últimos 5): " + f1d(fo.avg) + " pts" }; });
    const irr = ps.filter((p) => { const fo = formOf(p); return fo.len >= 3 && fo.len - fo.played >= 2 && fo.played >= 1; }).sort((a, b) => formOf(b).avg - formOf(a).avg).slice(0, 4);
    if (!opts.noGroups) group("🎲", "Irregulares", "Puntúan bien cuando juegan, pero se pierden partidos.", "irr", irr, (p) => { const fo = formOf(p); return { v: f1d(fo.avg), c: "pts al jugar", s: "Ha jugado " + fo.played + " de sus últimos " + fo.len, bar: (fo.played / fo.len) * 100 }; });
    group("⚠️", "Dudas de jugar", "Probabilidad baja de ser titulares.", "risk", risk, (p) => ({ v: p.prob + "%", c: "de jugar", bar: p.prob }));
    return { box, total: withCap() };
  }
  // Desglose de una jornada: AS, Marca y SofaScore (puntos de su tabla × 50% de tu liga), minutos y el resto
  // (goles, asistencias, tarjetas…) como diferencia con los puntos reales que Futmondo dio al jugador.
  const fmCache = {};
  const fmN = (x) => (Math.round(x * 10) / 10).toString().replace(".", ",");
  const fmS = (x) => (x > 0 ? "+" : "") + fmN(x);
  function fmToggle(card, row, chip, p, jn, total) {
    const old = card.querySelector(".an-fm-det");
    const same = chip.classList.contains("sel");
    row.querySelectorAll(".an-fm-chip.sel").forEach((c) => c.classList.remove("sel"));
    if (old) old.remove();
    if (same) return;
    chip.classList.add("sel");
    const det = el("div", "an-fm-det cx-sk");
    row.after(det);
    const draw = (j) => {
      det.innerHTML = "";
      const m = j && (j.matches || []).find((x) => Number(x.r) === Number(jn));
      if (!m || (m.as == null && m.marca == null && m.ss == null)) { det.textContent = "Sin desglose de esta jornada."; return; }
      const mins = Number(m.mins) || 0;
      const a = (Number(m.as) || 0) / 2, mc = (Number(m.marca) || 0) / 2, ss = (Number(m.ss) || 0) / 2, mn = mins >= 60 ? 1 : 0;
      const base = a + mc + ss + mn;
      let rest = Math.floor(total - base + 1e-9);
      // Porteros y defensas (60+ min): portería a cero +1, o -1 por cada 2 goles encajados (ayuda oficial; comprobado con datos reales).
      const oj = oppJ[teamCanon(p.equipo)] && oppJ[teamCanon(p.equipo)][jn];
      const defRole = /portero|defensa/.test(String(j.role || ""));
      let defLine = null;
      if (defRole && mins >= 60 && oj && oj.ga != null) {
        const v = oj.ga === 0 ? 1 : -Math.floor(oj.ga / 2);
        defLine = oj.ga === 0 ? ["Portería a cero", 1] : (v !== 0 ? ["Goles encajados (" + oj.ga + ")", v] : null);
        rest -= v;
      }
      const bar = (cls, lab, val) => { const r = el("div", "an-fm-bar " + cls); r.appendChild(el("span", "an-fm-bl", lab)); r.appendChild(el("b", null, val)); det.appendChild(r); };
      bar("pts", "💡 Puntos J" + jn, String(total));
      bar("as", "AS", fmN(a));
      bar("marca", "MARCA", fmN(mc));
      bar("ss", "SofaScore", fmN(ss));
      bar("min", "Min. jugados", mins + "' · " + fmS(mn));
      if (defLine) bar("extra" + (defLine[1] < 0 ? " neg" : " pos"), defLine[0], fmS(defLine[1]));
      if (rest !== 0) bar("extra" + (rest < 0 ? " neg" : " pos"), rest < 0 ? "Otros descuentos (p. ej. goles encajados o tarjetas)" : "Goles, asistencias y otros", fmS(rest));
      const sum = base + rest + (defLine ? defLine[1] : 0);
      det.appendChild(el("div", "an-fm-dn", "AS, Marca y SofaScore son los puntos de su tabla × 50% (tu liga)." + (Math.abs(sum - total) > 0.01 ? " Suma " + fmN(sum) + "; Futmondo redondea a " + total + "." : "") + " AS, Marca, SofaScore y minutos salen directos de Futmondo; la última línea, si sale, es la diferencia hasta los puntos reales."));
    };
    if (fmCache[p.id]) { draw(fmCache[p.id]); return; }
    fetch(API + "/jugador?id=" + encodeURIComponent(p.id)).then((r) => r.json()).then((j) => { fmCache[p.id] = j; if (det.isConnected) draw(j); }).catch(() => { det.textContent = "No se pudo cargar el desglose."; });
  }
  // Toda la temporada de un jugador: cada partido con rival, minutos y lo que aportan AS, Marca y SofaScore (puntos de su tabla × 50% de tu liga).
  function ssToggle(card, btn, p, pid, ptsByJ) {
    const old = card.querySelector(".an-ss");
    if (old) { old.remove(); btn.textContent = "📅 Ver toda la temporada"; return; }
    btn.textContent = "🔼 Ocultar temporada";
    const box = el("div", "an-ss cx-sk");
    btn.after(box);
    const draw = (j) => {
      box.innerHTML = "";
      const ms = ((j && j.matches) || []).filter((m) => m.finished).sort((a, b) => Number(b.r) - Number(a.r));
      if (!ms.length) { box.textContent = "Sin partidos terminados todavía."; return; }
      const tc = teamCanon(p.equipo || "");
      const pl = ms.filter((m) => (Number(m.mins) || 0) > 0);
      const avgOf = (k) => (pl.length ? pl.reduce((s, m) => s + (Number(m[k]) || 0) / 2, 0) / pl.length : 0);
      const s60 = pl.filter((m) => Number(m.mins) >= 60).length;
      const sea = seasonOf(p);
      const sum = el("div", "an-ss-sum");
      sum.appendChild(el("b", null, "Jugó " + pl.length + " de " + ms.length + " partidos de su equipo"));
      sum.appendChild(el("span", null, s60 + (s60 === 1 ? " partido con 60 min o más" : " partidos con 60 min o más") + (sea ? " · media de la temporada " + f1e(sea.avg) + " pts por partido jugado" : "")));
      box.appendChild(sum);
      const tb = el("div", "an-ss-t");
      const hd = el("div", "an-ss-r hd"); ["J", "Rival", "Min", "Pts", "AS", "Marca", "Sofa"].forEach((h) => hd.appendChild(el("span", null, h))); tb.appendChild(hd);
      ms.forEach((m) => {
        const played = (Number(m.mins) || 0) > 0;
        const home = teamCanon(m.home) === tc;
        const r = el("div", "an-ss-r" + (played ? "" : " none"));
        r.appendChild(el("span", null, "J" + m.r));
        { const rv = el("span", "rv"); rv.appendChild(el("span", "ic", home ? "🏠" : "✈️")); rv.appendChild(el("span", "nm", String(home ? m.away : m.home).split(" de ")[0])); r.appendChild(rv); }
        r.appendChild(el("span", null, played ? m.mins + "'" : "–"));
        const tp = ptsByJ ? ptsByJ[Number(m.r)] : undefined;
        { const pc = el("span", tp !== undefined ? "pt" : "nd"); if (tp !== undefined && tp !== 0) { const pb = el("b", tp <= 3 ? "l" : tp >= 10 ? "h" : "m", String(tp)); pc.appendChild(pb); } else pc.textContent = "–"; r.appendChild(pc); }
        [m.as, m.marca, m.ss].forEach((v) => r.appendChild(el("span", null, played && v != null ? fmN((Number(v) || 0) / 2) : "–")));
        tb.appendChild(r);
      });
      box.appendChild(tb);
    };
    const withHist = (j) => fetch(API + "/historial-puntos?ids=" + encodeURIComponent(pid)).then((r) => r.json()).then((h) => { const o = (h && h.pts && h.pts[pid]) || {}; Object.keys(o).forEach((n) => { if (ptsByJ && ptsByJ[n] === undefined) ptsByJ[n] = o[n]; }); return j; }).catch(() => j);
    if (fmCache[pid]) { withHist(fmCache[pid]).then(draw); return; }
    fetch(API + "/jugador?id=" + encodeURIComponent(pid)).then((r) => r.json()).then((j) => { fmCache[pid] = j; return withHist(j); }).then((j) => { if (box.isConnected) draw(j); }).catch(() => { box.textContent = "No se pudo cargar la temporada."; });
  }
  // Forma de cada jugador: puntos de Futmondo en sus últimas 5 jornadas, con jornada y rival.
  function renderForma(box, players, d) {
    box.innerHTML = "";
    box.appendChild(el("div", "estado-title", "📊 Forma de tus jugadores"));
    const j0 = d && d.capJornada ? d.capJornada - 1 : 0;
    const tits = (d && d.titulares) || [];
    const sorted = players.slice().sort((a, b) => (tits.indexOf(a) >= 0 ? 0 : 1) - (tits.indexOf(b) >= 0 ? 0 : 1));
    const GR = [["POR", "🧤", "Porteros"], ["DEF", "🛡️", "Defensas"], ["CEN", "🎯", "Medios"], ["DEL", "⚽", "Delanteros"]];
    const grid = el("div", "an-fm-list");
    GR.forEach((g) => {
     const arr = sorted.filter((p) => p.pos === g[0]);
     if (!arr.length) return;
     const det = el("details", "an-fg");
     const sm = el("summary", "an-fg-s");
     sm.appendChild(el("span", "an-fg-t", g[1] + " " + g[2]));
     sm.appendChild(el("span", "an-fg-n", String(arr.length)));
     sm.appendChild(el("span", "an-fg-sum", "~" + f1e(arr.reduce((a, p) => a + expOf(p), 0)) + " pts"));
     det.appendChild(sm);
     const inner = el("div", "an-fg-b");
     arr.forEach((p) => {
      const card = el("div", "an-fm-card" + (tits.indexOf(p) >= 0 ? "" : " bench"));
      const head = el("div", "an-fm-head");
      const ph = el("div", "an-fm-ph"); ph.appendChild(photoImg(photoOf(p))); head.appendChild(ph);
      const tx = el("div", "an-fm-tx");
      const nm = el("b", null, p.last || p.nombre); tx.appendChild(nm);
      tx.appendChild(el("small", null, (p.equipo || "") + (tits.indexOf(p) >= 0 ? "" : " · banquillo")));
      head.appendChild(tx);
      const mini = el("div", "an-fm-mini");
      { const fa = (p.fitness || []).map(Number); fa.slice(-5).forEach((v, i, arr) => { const k = arr.length - 1 - i; const jn = jLab(p.equipo, fa.length, k, j0); const ci = el("i", v === 0 ? "z" : v <= 3 ? "l" : v >= 10 ? "h" : "m"); ci.appendChild(el("em", null, jn ? "J" + jn : "")); ci.appendChild(document.createTextNode(v === 0 ? "–" : String(Math.round(v)))); mini.appendChild(ci); }); }
      head.appendChild(mini);
      card.appendChild(head);
      const body = el("div", "an-fm-body");
      card.appendChild(body);
      head.addEventListener("click", () => card.classList.toggle("open"));
      const f = (p.fitness || []).map(Number);
      const row = el("div", "an-fm-row");
      const len = f.length;
      const ptsByJ = {};
      (() => { const r = f.map((v, i) => [v, i]).reverse(), o = []; for (let q = 0; q < r.length; q += 5) o.push(...r.slice(q, q + 5).reverse()); return o; })().forEach(([v, i]) => {
        const jn = jLab(p.equipo, len, len - 1 - i, j0);
        if (jn) ptsByJ[jn] = v;
        const op = jn && oppJ[teamCanon(p.equipo)] && oppJ[teamCanon(p.equipo)][jn];
        const c = el("div", "an-fm-chip " + (v === 0 ? "none" : v <= 3 ? "low" : v >= 10 ? "high" : "mid"));
        c.appendChild(el("div", "an-fm-j", jn ? "J" + jn : "–"));
        const mid = el("div", "an-fm-op");
        if (op) { if (op.crest) { const im = el("img"); im.src = op.crest; im.alt = ""; im.loading = "lazy"; mid.appendChild(im); } mid.appendChild(haIcon(op.home)); }
        c.appendChild(mid);
        if (op && op.rival) c.appendChild(el("div", "an-fm-rv", String(op.rival).replace(/^(Real|Club|CD|RC|UD|CA|Rayo)\s+/i, "").split(" ")[0]));
        c.appendChild(el("div", "an-fm-v", v === 0 ? "–" : String(v)));
        if (v !== 0 && p.id && jn) { c.classList.add("tap"); c.setAttribute("role", "button"); c.setAttribute("tabindex", "0"); c.addEventListener("click", () => fmToggle(card, row, c, p, jn, v)); }
        row.appendChild(c);
      });
      if (!f.length) row.appendChild(el("div", "muted small", "Sin datos de sus últimos partidos."));
      body.appendChild(row);
      if (f.some((v) => v !== 0) && p.id) body.appendChild(el("div", "an-fm-hint", "👆 Toca una jornada para ver de dónde salen sus puntos"));
      const pid = p.id || (seasonOf(p) && seasonOf(p).id);
      if (pid) {
        const sb = el("button", "an-ss-btn", "📅 Ver toda la temporada"); sb.type = "button";
        sb.addEventListener("click", () => ssToggle(card, sb, p, pid, ptsByJ));
        body.appendChild(sb);
      }
      inner.appendChild(card);
     });
     det.appendChild(inner);
     det.addEventListener("toggle", () => { if (det.open) inner.querySelectorAll(".an-fm-card").forEach((c) => c.classList.add("open")); });
     grid.appendChild(det);
    });
    box.appendChild(grid);
  }
  function idealRules(ideal) {
    const d = el("details", "an-rules");
    d.appendChild(el("summary", null, "¿Cómo se elige el once ideal?"));
    const ul = el("div", "an-rules-b");
    const f1 = (x) => x.toFixed(1).replace(".", ",");
    [["POR", "Portero"], ["DEF", "Defensas"], ["CEN", "Centrocampistas"], ["DEL", "Delanteros"]].forEach((g) => {
      const arr = ideal.by[g[0]] || [];
      if (!arr.length) return;
      const n = g[0] === "POR" ? 1 : ideal.formacion.split("-")[g[0] === "DEF" ? 0 : g[0] === "CEN" ? 1 : 2] * 1;
      ul.appendChild(el("div", "an-rules-g", g[1]));
      arr.forEach((p, i) => {
        const fo = formOf(p);
        const ser = (p.fitness || []).length ? (p.fitness || []).join("-") : "sin datos";
        const out = (p.san || p.inj || /SANC|LESI/i.test(p.estado || "")) && (p.prob == null || p.prob < 10);
        const row = el("div", "an-rules-row" + (i < n ? " in" : " out"));
        row.appendChild(el("b", null, (i < n ? "✅ " : "▫️ ") + (p.last || p.nombre) + " → " + f1(expOf(p)) + " pts esperados"));
        row.appendChild(el("div", "an-rules-d", out ? "Sancionado/lesionado: vale 0." : (fo.season ? "media " + f1(fo.season.avg) + " en los " + fo.season.n + " partidos que ha jugado esta temporada (últimos 5, de antiguo a reciente: " + ser + ") × " : "media " + f1(fo.avg) + " en los " + fo.played + " partidos que jugó (últimos 5, de antiguo a reciente: " + ser + ") × ") + (p.prob != null ? p.prob + "% de jugar" : "sin dato de probabilidad (se usa 60%)") + (p.casa === true ? " · juega en casa" : p.casa === false ? " · juega fuera" : "")));
        ul.appendChild(row);
      });
    });
    d.appendChild(ul);
    return d;
  }
  let anRefT = null;
  async function anRefresh() {
    if (document.hidden || !anData || anStale) return;
    const ps = [].concat(anData.titulares || [], anData.suplentes || []);
    if (!ps.length) return;
    let r = null;
    try { r = await (await fetch(API + "/analiza-refresco?n=" + encodeURIComponent(ps.map((p) => p.nombre + "~" + (p.equipo || "")).join("|")), { cache: "no-store" })).json(); } catch (e) { return; }
    if (!r || !r.items) return;
    let ch = false;
    ps.forEach((p) => {
      const it = r.items[p.nombre]; if (!it) return;
      if (it.prob != null && it.prob !== p.prob) { p.prob = it.prob; ch = true; }
      // Lesionado solo si Futmondo lo dice (FutbolFantasy marca a veces a quien está disponible).
      const inj = !!it.inj && /^LESI/i.test(p.estado || "");
      if (!!it.san !== !!p.san || inj !== !!p.inj) { p.san = !!it.san; p.inj = inj; ch = true; }
    });
    if (ch) { const y = window.scrollY; renderAnalisis(anData); window.scrollTo(0, y); const m = $("anMsg"); if (m) m.textContent = "🔄 Alineaciones probables actualizadas a las " + new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }); }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) anRefresh(); });

  // Caja de jugador (capitán recomendado y cláusulas bajas): misma foto y mismo recuadro.
  // Cuándo se puede pagar la cláusula de un jugador: sale de la misma lista que "Clausulazo jugoso"
  let clausFetching = null;
  const clausKey = (x) => stripAccents(String(x || "").toLowerCase()).replace(/[^a-z0-9 ]/g, "").trim();
  const clausExtra = {};
  function clausLookup(id, name) {
    let list = clausAll && clausAll.length ? clausAll : null;
    if (!list) { try { const c = JSON.parse(localStorage.getItem("claus_cache") || "null"); if (c && c.players) list = c.players; } catch (e) {} }
    const nk = clausKey(name);
    const extra = (id && clausExtra["id:" + id]) || clausExtra["n:" + stripAccents(String(name || "").toLowerCase())];
    if (!list) return extra || null;
    const byId = list.find((x) => id && String(x.id) === String(id));
    if (byId) return byId;
    const exact = list.filter((x) => nk && clausKey(x.name) === nk);
    if (exact.length === 1) return exact[0];
    const lastW = nk.split(" ").pop();
    const part = list.filter((x) => { const k = clausKey(x.name); return nk && (k.includes(nk) || nk.includes(k) || (lastW.length > 3 && k.split(" ").pop() === lastW)); });
    return exact[0] || (part.length === 1 ? part[0] : null) || extra || null;
  }
  function paintLock(lk, final) {
    const info = clausLookup(lk.dataset.pid, lk.dataset.pn);
    if (!info) {
      if (final) { lk.className = "an-pb-lock nd"; lk.textContent = "⏳ Sin dato de cuándo se libera"; return; }
      if (!clausFetching) {
        const repaint = (fin) => document.querySelectorAll(".an-pb-lock").forEach((x) => { if (!x.textContent || x.classList.contains("nd")) paintLock(x, fin); });
        clausFetching = fetch(API + "/clausulas").then((r) => r.json()).then((d) => {
          const l = (d && d.players) || [];
          if (l.length) { clausAll = l; try { localStorage.setItem("claus_cache", JSON.stringify({ at: Date.now(), jornada: Number(d.jornada) || 0, players: l })); } catch (e) {} }
        }).catch(() => {}).then(() => {
          repaint(false);
          // Los que no están en el top 40 de Clausulazo: se piden uno a uno
          const miss = [...document.querySelectorAll(".an-pb-lock")].filter((x) => !x.textContent && !clausLookup(x.dataset.pid, x.dataset.pn));
          if (!miss.length) return;
          const ids = [...new Set(miss.map((x) => x.dataset.pid).filter(Boolean))];
          const names = [...new Set(miss.filter((x) => !x.dataset.pid).map((x) => x.dataset.pn).filter(Boolean))];
          return fetch(API + "/clausula-info?ids=" + encodeURIComponent(ids.join(",")) + "&names=" + encodeURIComponent(names.join("|")))
            .then((r) => r.json())
            .then((d) => { ((d && d.info) || []).forEach((i) => { clausExtra[i.key] = { unlock: i.unlock, clause: i.price }; }); })
            .catch(() => {});
        }).then(() => repaint(true));
      }
      return;
    }
    const blocked = info.unlock && new Date(info.unlock).getTime() > Date.now();
    lk.className = "an-pb-lock " + (blocked ? "blk" : "open");
    lk.textContent = blocked ? "🔒 Se libera el " + fmtDiaLargo(info.unlock) : "🔓 Disponible: ya pueden pagar su cláusula";
  }
  const FACE_ZOOM = { "unai simon": { s: 0.98, y: -11 } };
  function plBox(p, o) {
    o = o || {};
    const mm = (x) => (x / 1e6).toFixed(1).replace(".", ",") + " M";
    const card = el("div", "an-pb" + (o.clause ? " an-pb-cl" : " an-pb-cap"));
    const ph = el("div", "an-pb-ph");
    const pa = photoOf(p);
    const im = photoImg(pa && pa.indexOf("avatar.svg") < 0 ? pa : (p.photo || pa));
    const z = FACE_ZOOM[stripAccents(String(p.nombre || p.name || "").toLowerCase())];
    if (z) im.style.transform = "translateY(" + z.y + "%) scale(" + z.s + ")";
    ph.appendChild(im);
    card.appendChild(ph);
    const tx = el("div", "an-pb-tx");
    tx.appendChild(el("b", "an-pb-n", p.nombre || p.last || ""));
    if (o.clause) {
      const diff = p.clause - p.valor;
      const r = el("div", "an-pb-r"); r.appendChild(el("span", null, "Cláusula")); r.appendChild(el("b", null, mm(p.clause))); tx.appendChild(r);
      const v = el("div", "an-pb-r"); v.appendChild(el("span", null, "Valor")); v.appendChild(el("b", null, mm(p.valor))); tx.appendChild(v);
      tx.appendChild(el("div", "an-pb-diff", "+" + mm(diff) + " sobre valor"));
      const lk = el("div", "an-pb-lock"); lk.dataset.pid = String(p.id || ""); lk.dataset.pn = String(p.nombre || p.name || "");
      tx.appendChild(lk);
      paintLock(lk);
    } else {
      const jNext = anData && Number(anData.capJornada) || 0;
      card.classList.add("an-pb-capv");
      // 1) De qué equipo es
      const own = el("div", "an-pb-own");
      const olg = clubLogo(p.equipo || p.team || "", ""); if (olg) { const i0 = el("img"); i0.src = olg; i0.alt = ""; own.appendChild(i0); }
      const PN = { POR: "Portero", DEF: "Defensa", CEN: "Centrocampista", DEL: "Delantero" };
      own.appendChild(el("span", null, [p.equipo || p.team || "", PN[p.pos] || ""].filter(Boolean).join(" · ")));
      tx.appendChild(own);
      card.appendChild(tx);
      // 2) Próximo partido (bloque aparte)
      if (p.rival) {
        const sec = el("div", "an-pb-sec");
        sec.appendChild(el("small", "an-pb-k", "Próximo partido" + (jNext ? " · J" + jNext : "")));
        const m = el("div", "an-pb-match");
        const lg = clubLogo(p.rival, ""); if (lg) { const i2 = el("img"); i2.src = lg; i2.alt = ""; m.appendChild(i2); }
        m.appendChild(el("span", null, "Juega contra " + p.rival));
        sec.appendChild(m);
        let when = "";
        if (p.fecha) { const d = new Date(p.fecha); if (!isNaN(d)) when = d.toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).replace(",", " ·"); }
        const chips = el("div", "an-pb-chips");
        if (p.casa === true || p.casa === false) { const hc = el("span", "an-pb-chip " + (p.casa ? "home" : "away")); hc.appendChild(haIcon(p.casa)); hc.appendChild(document.createTextNode(p.casa ? "En casa" : "Fuera")); chips.appendChild(hc); }
        if (when) chips.appendChild(el("span", "an-pb-chip", when));
        if (chips.childNodes.length) sec.appendChild(chips);
        if (p.rivalPos) sec.appendChild(el("div", "an-pb-when", "📊 " + p.rival + " es " + p.rivalPos + "º de " + (p.rivalN || 20) + " (" + p.rivalPts + " pts en " + p.rivalPj + " partidos)" + (p.rivalPos >= (p.rivalN || 20) - 3 ? " · de los últimos" : "")));
        card.appendChild(sec);
      }
      // 3) Sus puntos (bloque aparte)
      const f = (p.fitness || []).map(Number).slice(-5);
      const sec2 = el("div", "an-pb-sec");
      sec2.appendChild(el("small", "an-pb-k", "Sus puntos"));
      if (f.length) {
        const row = el("div", "an-pb-last an-pb-lastj"); row.appendChild(el("span", null, "Últimos"));
        const lenAll = (p.fitness || []).length;
        f.forEach((v, i0) => {
          const i = f.length - 1 - i0;
          let jn = 0; try { jn = jLab(p.equipo || p.team, lenAll, i); } catch (e) {}
          const c = el("i", v === 0 ? "z" : v <= 3 ? "l" : v >= 10 ? "h" : "m");
          c.appendChild(el("em", null, jn ? "J" + jn : ""));
          c.appendChild(document.createTextNode(v === 0 ? "–" : String(Math.round(v))));
          if (jn) c.title = "Jornada " + jn;
          row.appendChild(c);
        });
        sec2.appendChild(row);
      }
      const bits = [];
      const fo = formOf(p);
      if (fo && fo.season) bits.push("Media " + f1e(fo.season.avg) + " en la temporada");
      if (p.prob != null) bits.push(p.prob + "% de jugar");
      if (bits.length) sec2.appendChild(el("div", "an-pb-why", bits.join(" · ")));
      card.appendChild(sec2);
      if (o.capRisky) card.appendChild(el("div", "an-cap-warn", "⚠️ Ninguno tiene la titularidad asegurada."));
    }
    if (!card.contains(tx)) card.appendChild(tx);
    return card;
  }

  let anTab = "equipo"; try { anTab = localStorage.getItem("merc_antab") || "equipo"; } catch (e) {}
  function renderAnalisis(d) {
    anData = d;
    cargarProbE();
    const outRoot = $("anOut");
    if (!outRoot) return;
    outRoot.innerHTML = "";
    // Tres secciones con pestañas: Tu equipo · Once ideal IA · Tus jugadores
    const tabBar = el("div", "an-tabs"); tabBar.setAttribute("role", "tablist");
    const secA = el("div", "an-tabsec an-tabsec-a"), secB = el("div", "an-tabsec"), secC = el("div", "an-tabsec");
    const TI = {
      equipo: '<path d="M8 3.5L3 6.5l2 4 2.2-1V20h9.6V9.5l2.2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
      ideal: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/><circle cx="12" cy="12" r="2.6"/><path d="M3 9.5h2.8v5H3M21 9.5h-2.8v5H21"/>',
      jug: '<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.8 3.4-6 7-6s6.4 2.2 7 6"/>'
    };
    const TABS = [["equipo", "", "Tu equipo", secA], ["ideal", "", "Once ideal", secB], ["jug", "", "Tus jugadores", secC]];
    const tabBtns = {};
    const showTab = (k) => {
      try { anTab = k; localStorage.setItem("merc_antab", k); } catch (e) {}
      TABS.forEach((t) => { const on = t[0] === k; t[3].hidden = !on; tabBtns[t[0]].classList.toggle("on", on); tabBtns[t[0]].setAttribute("aria-selected", on ? "true" : "false"); });
    };
    TABS.forEach((t) => {
      const b = el("button", "an-tab"); b.type = "button"; b.setAttribute("role", "tab");
      { const ic = el("span", "an-tab-ic"); ic.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + TI[t[0]] + "</svg>"; b.appendChild(ic); } b.appendChild(el("span", "an-tab-t", t[2]));
      b.addEventListener("click", () => { showTab(t[0]); const r = tabBar.getBoundingClientRect(); if (r.top < 0) window.scrollTo({ top: window.scrollY + r.top - 120 }); });
      tabBtns[t[0]] = b; tabBar.appendChild(b);
    });
    outRoot.appendChild(tabBar); outRoot.appendChild(secA); outRoot.appendChild(secB); outRoot.appendChild(secC);
    let cur = secA;
    const out = { appendChild: (n) => cur.appendChild(n) };
    try {
      const names = [].concat(d.titulares || [], d.suplentes || []).map((p) => p.nombre).filter(Boolean);
      if (names.length) { myTeam = names; localStorage.setItem("merc_myteam", JSON.stringify(names)); updateNewsFilter(); }
    } catch (e) {}
    const scoreOf = (p) => {
      if (String(p.estado || "").toUpperCase().indexOf("LESI") >= 0) return 5;
      const f = p.fitness || [];
      const avg = f.length ? f.reduce((a, b) => a + (Number(b) || 0), 0) / f.length : 0;
      const prob = p.prob != null ? p.prob : 60;
      let s = avg * 9 + (prob - 50) * 0.5;
      if (p.casa === true) s += 4; else if (p.casa === false) s -= 2;
      if (p.pos2) s += 2;
      return Math.max(5, Math.min(99, Math.round(s)));
    };
    const tits = (d.titulares = d.titulares || []);
    const sups = (d.suplentes = d.suplentes || []);
    if (tits.length) {
      const nota = Math.round(tits.reduce((a, p) => a + scoreOf(p), 0) / tits.length);
      const parts = ["DEL", "CEN", "DEF", "POR"].map((k) => { const g = tits.filter((p) => p.pos === k); return g.length ? k + " " + Math.round(g.reduce((a, p) => a + scoreOf(p), 0) / g.length) : null; }).filter(Boolean);
      const box = el("div", "an-nota");
      box.appendChild(el("div", "an-nota-num", nota + "/100"));
      box.appendChild(el("div", "an-nota-txt", "Nota de tu once · " + parts.join(" · ")));
      // Capitán: en el modo Full Mundo dobla los puntos que haga, así que lo
      // que de verdad importa no es la nota genérica del once (esa vale para
      // defensas y porteros, que rara vez interesan de capitán), sino quién
      // tiene más TECHO de puntos: un centrocampista o delantero (nunca un
      // defensa ni el portero) que además esté EN RACHA ahora mismo, no solo
      // "de media bueno". Por eso aquí se usa una nota aparte (capScoreOf)
      // que pesa el pico reciente de forma (no solo la media) y el nivel de
      // puntos de la temporada, y se filtra a CEN/DEL.
      const capScoreOf = (p) => {
        if (String(p.estado || "").toUpperCase().indexOf("LESI") >= 0) return 0;
        // Puntos esperados (media según "Calcular con" × prob. de jugar) + pequeño extra por jugar en casa.
        // Ya NO se premia el partidazo suelto: un pico de 24 hace una jornada no hace capitán a nadie.
        return expOf(p) + (p.casa === true ? 0.6 : p.casa === false ? -0.3 : 0) + (p.pos2 ? 0.3 : 0);
      };
      // El capitán dobla puntos si juega, pero no dobla NADA si se queda en
      // el banco — así que antes de mirar quién está más en racha hay que
      // descartar a quien no tenga la titularidad prácticamente asegurada
      // (como le pasó a Lemar: buena forma pero sin sitio fijo). Solo se
      // entra en el "banco" de candidatos arriesgados (prob < 85%) si NO
      // queda nadie seguro entre los CEN/DEL.
      const SAFE_PROB = 85;
      const isSafe = (p) => p.prob != null && p.prob >= SAFE_PROB && String(p.estado || "").toUpperCase().indexOf("LESI") < 0;
      let capList = tits.filter((p) => (p.pos === "CEN" || p.pos === "DEL") && isSafe(p)).slice().sort((a, b) => capScoreOf(b) - capScoreOf(a));
      let capRisky = false;
      if (!capList.length) { capList = tits.filter((p) => p.pos === "CEN" || p.pos === "DEL").slice().sort((a, b) => capScoreOf(b) - capScoreOf(a)); capRisky = true; }
      if (!capList.length) { capList = tits.filter((p) => p.pos !== "POR").slice().sort((a, b) => capScoreOf(b) - capScoreOf(a)); capRisky = true; }
      if (capList.length) {
        const top = capList[0];
        const cap = el("div", "an-capitan");
        cap.style.order = "2";
        cap.appendChild(el("div", "an-capitan-t", "👑 Capitán recomendado"));
        cap.appendChild(plBox(top, { capDetail: true, capRisky }));
        const cur = d.capActual ? findRosterPlayer(d.capActual, tits) : null;
        if (cur) {
          const same = cur === top;
          cap.appendChild(el("div", "an-cap-cur" + (same ? " ok" : ""), same ? "✅ Ya lo tienes de capitán" : "Ahora tienes de capitán a " + (cur.last || cur.nombre)));
        }
        out.appendChild(cap);
      }
      const cla = tits.concat(sups).filter((p) => p.clause && p.valor && p.clause < p.valor * 1.6).sort((a, b) => (a.clause / a.valor) - (b.clause / b.valor));
      if (cla.length) {
        const cb = el("div", "an-clauses"); cb.style.order = "3";
        cb.appendChild(el("div", "an-clauses-t", "🔒 Te pueden robar a estos"));
        cb.appendChild(el("div", "an-clauses-info", "Cláusula muy cerca de su valor: fácil de robar. Súbesela."));
        const list = el("div", "an-cl2-list");
        cla.slice(0, 8).forEach((p) => list.appendChild(plBox(p, { clause: true })));
        cb.appendChild(list);
        out.appendChild(cb);
      }
    }
    if (anStale) {
      const bar = el("div", "an-tools");
      bar.appendChild(el("div", "an-stale", "✏️ Has cambiado jugadores. Vuelve a analizar:"));
      const b = el("button", "btn-primary big", "🔄 Analizar de nuevo");
      b.addEventListener("click", reanalizar);
      bar.appendChild(b);
      outRoot.insertBefore(bar, tabBar);
    }

    function swapMembers(a, b) {
      const aTit = tits.indexOf(a) >= 0;
      const pa = a.pos, pb = b.pos;
      if (aTit) { tits.splice(tits.indexOf(a), 1); sups.push(a); sups.splice(sups.indexOf(b), 1); tits.push(b); }
      else { sups.splice(sups.indexOf(a), 1); tits.push(a); tits.splice(tits.indexOf(b), 1); sups.push(b); }
      a.pos = pb; b.pos = pa;
      anStale = true; renderAnalisis(d);
    }
    function swapPicker(a) {
      const aTit = tits.indexOf(a) >= 0;
      const others = aTit ? sups : tits;
      if (!others.length) { openPicker("Cambiar jugador", (pl) => applyPlayer(a, pl)); return; }
      const root = el("div");
      root.appendChild(el("h2", "ficha-name", aTit ? "Sentar a " + (a.nombre || "") + " por…" : "Meter a " + (a.nombre || "") + " por…"));
      const list = el("div", "pick-list");
      others.forEach((o) => {
        const row = el("button", "cmp-sugrow"); row.type = "button";
        const ph = el("span", "cmp-sugphoto"); ph.appendChild(photoImg(photoOf(o))); row.appendChild(ph);
        const bb = el("span", "cmp-sugbody");
        bb.appendChild(el("span", "cmp-sugname", o.nombre || ""));
        bb.appendChild(el("span", "cmp-sugteam", (o.pos || "") + (o.prob != null ? " · juega " + o.prob + "%" : "")));
        row.appendChild(bb);
        row.addEventListener("click", () => { swapMembers(a, o); closeModal(); });
        list.appendChild(row);
      });
      root.appendChild(list);
      showModal(root);
    }
    // Solo cubre de otra posición quien tiene multiposición (el suplente o el
    // titular); el resto solo cubre su misma posición.
    // Posiciones en las que puede jugar un jugador: la de la captura, y sus
    // dos posiciones reales del mercado (la de la captura de tu once es donde
    // LO HAS PUESTO tú, así que la del hueco que se libera es tit.pos).
    const posCodes = (p) => {
      const set = new Set([p.pos, p.pos2].filter(Boolean));
      const q = (all || []).find((x) => String(x.id) === String(p.id));
      if (q) [q.role, q.role2].forEach((r) => { const b = roleBadge(r); if (b) set.add(b === "MED" ? "CEN" : b); });
      return set;
    };
    const covers = (sub, tit) => posCodes(sub).has(tit.pos);
    function buildSwapPlan() {
      const pairs = [];
      const T = (p) => (p.fecha ? new Date(p.fecha).getTime() : null);
      const used = new Set();
      tits.slice().sort((a, b) => (T(a) == null ? Infinity : T(a)) - (T(b) == null ? Infinity : T(b))).forEach((tit) => {
        const tt = T(tit);
        const cands = sups.filter((sub) => !used.has(sub) && T(sub) != null && covers(sub, tit) && (tt == null || T(sub) > tt));
        cands.sort((a, b) => (a.pos === tit.pos ? 0 : 1) - (b.pos === tit.pos ? 0 : 1) || T(a) - T(b));
        const cand = cands[0];
        if (cand) { used.add(cand); pairs.push({ pos: tit.pos, tit, sub: cand }); }
      });
      return pairs;
    }
    // Suplentes que juegan ANTES que todos los titulares a los que podrian
    // sustituir: desde que empieza su partido ya no se pueden meter.
    const useless = sups.filter((sub) => {
      if (!sub.fecha) return false;
      const st = new Date(sub.fecha).getTime();
      const tg = tits.filter((t) => covers(sub, t) && t.fecha);
      return tg.length > 0 && tg.every((t) => new Date(t.fecha).getTime() >= st);
    });
    const swapPairs = buildSwapPlan();
    // Los que juegan en el primer día de la jornada (de todo tu plantel): se avisa también en los titulares.
    const dayOf = (f) => new Date(f).toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
    const earlyDay = [].concat(tits, sups).filter((p) => p.fecha).map((p) => dayOf(p.fecha)).sort()[0] || "";
    // Campo y banquillo: EXACTAMENTE la misma plantilla que "Alineaciones
    // probables" (EduAlineacion.card): mismas fotos, % de titularidad, avisos
    // de duda/sancionado/lesionado y banquillo.
    const POSLAB = { POR: "Portero", DEF: "Defensa", CEN: "Mediocampista", DEL: "Delantero" };
    const whenOf = (f) => { if (!f) return ""; const d = new Date(f); if (isNaN(d)) return ""; return d.toLocaleString("es-ES", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).replace(",", ""); };
    const matchOf = (p) => (p.rival ? { rival: p.rival, logo: clubLogo(p.rival, ""), when: whenOf(p.fecha) } : null);
    const toSide = (p, pos) => ({ probE: eWeb(p.id, p.prob), match: matchOf(p), name: p.nombre, full: p.nombre, pos: POSLAB[pos || p.pos] || "Mediocampista", photo: p.photo || "", prob: p.prob != null ? p.prob : null, san: !!p.san || /SANC/i.test(p.estado || ""), inj: !!p.inj || /LESI/i.test(p.estado || ""), _p: p, plan: (() => { const x = swapPairs.find((q) => q.tit === p); return x ? (x.sub.last || x.sub.nombre) : ""; })(), note: useless.indexOf(p) >= 0 ? "⏱ juega pronto" : (earlyDay && p.fecha && dayOf(p.fecha) === earlyDay ? "⏱ juega pronto" : "") });
    const myIds = new Set([].concat(tits, sups).map((p) => String(p.id || "")).filter(Boolean));
    const pool = (all || []).filter((q) => myIds.has(String(q.id)));
    anPool = pool;
    const cardOpts = (title) => ({ pool, title, noAuto: true, noCrest: true });
    const hookSwap = (card) => {
      card.querySelectorAll("a.pl").forEach((a) => {
        a.addEventListener("click", (ev) => {
          const m = (a.getAttribute("href") || "").match(/\/jugador\/([^/]+)/);
          const pl = m && [].concat(tits, sups).find((x) => String(x.id) === decodeURIComponent(m[1]));
          if (pl) { ev.preventDefault(); swapPicker(pl); }
        });
      });
    };
    if (window.EduAlineacion && tits.length) {
      const mine = window.EduAlineacion.card({ starters: tits.map((p) => toSide(p)), bench: [] }, "Tu equipo", "/img/avatar.svg", "", all, "probable", sups.map((p) => toSide(p)), cardOpts("Tu <b>once</b>"));
      hookSwap(mine);
      out.appendChild(mine);
      const bs = el("div", "an-base");
      bs.appendChild(el("div", "an-base-k", "Calcular con"));
      const seg = el("div", "an-base-seg");
      [["temporada", "Toda la temporada"], ["ultimos5", "Últimos 5 partidos"]].forEach((o) => {
        const b = el("button", "an-base-b" + (anBase === o[0] ? " on" : ""), o[1]); b.type = "button";
        b.addEventListener("click", () => { if (anBase === o[0]) return; anBase = o[0]; try { localStorage.setItem("merc_anbase", anBase); } catch (e) {} const y = window.scrollY; renderAnalisis(anData); window.scrollTo(0, y); });
        seg.appendChild(b);
      });
      bs.appendChild(seg);
      const myProj = projBox(tits, "📈 Puntuación probable de tu once", null, { cap: d.capActual ? findRosterPlayer(d.capActual, tits) : null });
      myProj.box.insertBefore(bs, myProj.box.children[1] || null);
      out.appendChild(myProj.box);
    // Análisis guardados antes traían un "ONCE IDEAL" escrito por la IA: se quita (ahora va arriba con reglas fijas).
    let aiTxt = String(d.analisis || "");
    if (/\*\*ONCE IDEAL\*\*/i.test(aiTxt)) aiTxt = /\*\*(?:MULTIPOSICI|CLAVES)/i.test(aiTxt) ? aiTxt.replace(/\*\*ONCE IDEAL\*\*[\s\S]*?(?=\*\*(?:MULTIPOSICI|CLAVES))/i, "") : "";
    cur = secC;
    if (aiTxt.trim()) {
      const kb = renderClaves(aiTxt, [].concat(tits, sups), tits);
      if (kb) {
        const sec = el("div", "estado-sec an-ai-top");
        sec.appendChild(el("div", "estado-title", "🔑 Claves de tu once"));
        sec.appendChild(kb);
        out.appendChild(sec);
      }
    }
      // Once ideal con reglas fijas (no lo decide la IA)
      cur = secB;
      const ideal = pickIdealXI(tits.concat(sups));
      if (ideal) {
        const wrap = el("div", "an-ideal");
        const hd = el("div", "an-ideal-head");
        hd.appendChild(el("span", "an-ideal-badge", "Recomendación de la IA"));
        hd.appendChild(el("div", "an-ideal-t", "Tu once ideal"));
        hd.appendChild(el("div", "an-ideal-s", "Formación " + ideal.formacion + " · el once que más puntos debería dar esta jornada"));
        wrap.appendChild(hd);
        if (!ideal.starters.some((p) => tits.indexOf(p) < 0) && !tits.some((p) => ideal.starters.indexOf(p) < 0)) wrap.appendChild(el("p", "an-ideal-diff", "✅ Tienes el mejor once posible"));
        const rest = tits.concat(sups).filter((p) => ideal.starters.indexOf(p) < 0);
        const posOf = new Map(ideal.slots.map((x) => [x.p, x.pos]));
        const ic = window.EduAlineacion.card({ starters: ideal.starters.map((p) => Object.assign(toSide(p, posOf.get(p)), { match: matchOf(p) })), bench: [] }, "Once ideal", "/img/avatar.svg", "", all, "probable", rest.map((p) => toSide(p)), cardOpts("Once <b>ideal</b>"));
        wrap.appendChild(ic);
        const idProj = projBox(ideal.starters, "📈 Puntuación probable del once ideal", myProj.total, { noGroups: true });
        idProj.box.classList.add("an-proj-dark");
        wrap.appendChild(idProj.box);
        const entran = ideal.starters.filter((p) => tits.indexOf(p) < 0);
        const salen = tits.filter((p) => ideal.starters.indexOf(p) < 0);
        if (entran.length || salen.length) {
          const sw = el("div", "an-sw");
          sw.appendChild(el("div", "an-sw-h", "Cambios respecto a tu once"));
          const swMax = Math.max(1, ...tits.concat(ideal.starters).map((q) => expOf(q)));
          const mk = (p, dir) => {
            const r = el("div", "an-sw-row " + dir);
            r.appendChild(el("span", "an-sw-ar", dir === "in" ? "▲" : "▼"));
            const ph = el("div", "an-sw-ph"); ph.appendChild(photoImg(photoOf(p))); r.appendChild(ph);
            const tx = el("div", "an-sw-tx");
            tx.appendChild(el("b", null, p.last || p.nombre));
            r.appendChild(tx);
            const ex = el("div", "an-sw-ex");
            const nb = el("div", "an-sw-n"); nb.appendChild(document.createTextNode(f1e(expOf(p)))); nb.appendChild(el("span", null, " pts"));
            ex.appendChild(nb);
            const bar = el("div", "an-sw-bar"); const fill = el("i"); fill.style.width = Math.max(6, Math.min(100, expOf(p) / swMax * 100)) + "%"; bar.appendChild(fill); ex.appendChild(bar);
            ex.appendChild(el("small", null, "esperados"));
            r.appendChild(ex);
            return r;
          };
          entran.forEach((p) => sw.appendChild(mk(p, "in")));
          salen.forEach((p) => sw.appendChild(mk(p, "out")));
          wrap.appendChild(sw);
        }
        out.appendChild(wrap);
      }
      cur = secC;
      const fb = el("div", "an-forma");
      out.appendChild(fb);
      anFormaRender = () => renderForma(fb, tits.concat(sups), d);
      anFormaRender();
    }


    // Plan de cambios por horario: en Futmondo puedes cambiar a un jugador
    // mientras NO haya jugado todavía (las veces que haga falta), pero en
    // cuanto haya puntuado algún titular, ya solo queda UN cambio de
    // emergencia para el resto de la jornada (no uno por posición). Por eso
    // conviene alinear primero a los que juegan antes y dejar en el banco,
    // como "segunda bala", a alguien de la misma posición que juegue más
    // tarde — así, si un titular lo hace mal, ese cambio de emergencia se
    // gasta en el que de verdad lo necesita. Esto se calcula aquí con las
    // fechas reales de cada partido, en vez de depender de que la IA lo
    // acierte en el texto libre.
    if (!secB.children.length) tabBtns.ideal.hidden = true;
    if (!secC.children.length) tabBtns.jug.hidden = true;
    if (!TABS.some((t) => t[0] === anTab && !tabBtns[t[0]].hidden)) anTab = "equipo";
    showTab(anTab);
    clearInterval(anRefT); anRefT = setInterval(anRefresh, 300000);
  }

  function renderCapHistorial() {}

  const anFile = $("anFile");
  if (anFile) anFile.addEventListener("change", () => {
    const f = anFile.files && anFile.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => { anImg = rd.result; const pv = $("anPreview"); if (pv) { pv.src = anImg; pv.classList.remove("hidden"); } const m = $("anMsg"); if (m) m.textContent = ""; };
    rd.readAsDataURL(f);
  });
  const anBtn = $("anBtn");
  if (anBtn) anBtn.addEventListener("click", async () => {
    if (!anImg) { $("anMsg").textContent = "Elige primero una captura de tu equipo."; return; }
    $("anOut").innerHTML = "";
    const d = await runAnaliza({ img: anImg }, "Analizando…");
    if (d) { anTab = "equipo"; try { localStorage.setItem("merc_antab", "equipo"); } catch (e) {} renderAnalisis(d); anAfterResult(); }
  });

  // Con el resultado en pantalla se esconde el bloque de subida (texto, desplegable y zona
  // de imagen) y queda un solo botón para volver a analizar.
  function anAfterResult() {
    try {
      const tab = $("tab-analiza");
      if (tab) tab.classList.add("an-done");
      const out = $("anOut");
      if (out && !$("anAgain")) {
        const bar = el("div", "an-again-bar");
        const b = el("button", "btn-primary big", "🔄 Analizar de nuevo");
        b.type = "button"; b.id = "anAgain";
        b.addEventListener("click", () => {
          const t = $("tab-analiza"); if (t) t.classList.remove("an-done");
          const o = $("anOut"); if (o) o.innerHTML = "";
          anImg = null;
          const pv = $("anPreview"); if (pv) { pv.src = ""; pv.classList.add("hidden"); }
          const fl = $("anFile"); if (fl) fl.value = "";
          const m = $("anMsg"); if (m) m.textContent = "";
          const drop = document.querySelector("#tab-analiza .an-drop");
          setTimeout(() => { (drop || $("anFile") || t || document.body).scrollIntoView({ block: "center", behavior: "smooth" }); }, 60);
        });
        bar.appendChild(b);
        out.insertBefore(bar, out.firstChild);
      }
      setTimeout(() => { const o = $("anOut"); if (o) window.scrollTo({ top: o.getBoundingClientRect().top + window.scrollY - 90, behavior: "smooth" }); }, 120);
    } catch (e) {}
  }

  const fclose = $("fichaClose"); if (fclose) fclose.addEventListener("click", closeModal);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { const ov = $("fichaOverlay"); if (ov && !ov.classList.contains("hidden")) closeModal(); } });
  const fov = $("fichaOverlay"); if (fov) fov.addEventListener("click", (e) => { if (e.target === fov) closeModal(); });

  const bind = (id, ev) => { const e = $(id); if (e) e.addEventListener(ev, () => { shown = 18; renderGrid(); }); };
  const searchEl = $("mjSearch");
  if (searchEl) {
    // Al tocar el buscador sube arriba para que las sugerencias queden a la vista.
    searchEl.addEventListener("focus", () => [120, 450, 800].forEach((t) => setTimeout(() => { try { if (document.activeElement !== searchEl) return; const r = searchEl.getBoundingClientRect(); if (Math.abs(r.top - 128) > 6) window.scrollBy(0, r.top - 128); } catch (e) {} }, t)));
  }
  if (searchEl) {
    // Sugerencias justo debajo del buscador: se ven aunque el teclado tape la lista.
    const sug = el("div", "mj-suggest"); sug.id = "mjSuggest"; sug.hidden = true;
    searchEl.insertAdjacentElement("afterend", sug);
    const upd = () => {
      const q = stripAccents(String(searchEl.value || "").toLowerCase()).trim();
      sug.innerHTML = "";
      if (q.length < 2 || !all || !all.length) { sug.hidden = true; return; }
      const hits = all.filter((p) => stripAccents(String(p.name || "").toLowerCase()).indexOf(q) >= 0).sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0)).slice(0, 6);
      if (!hits.length) { sug.appendChild(el("div", "mj-sug-empty", "Ningún jugador se llama así")); sug.hidden = false; return; }
      hits.forEach((p) => {
        const r = el("button", "mj-sug-row"); r.type = "button";
        const im = el("img", "mj-sug-ph"); im.src = p.photo || "/img/avatar.svg"; im.alt = ""; r.appendChild(im);
        const tx = el("span", "mj-sug-tx");
        const l1 = el("span", "mj-sug-l1"); l1.appendChild(el("b", null, p.name));
        const rb = roleBadge(p.role);
        if (rb) l1.appendChild(el("span", "posb posb-" + posCls(p.role), rb + (roleBadge(p.role2) ? "·" + roleBadge(p.role2) : "")));
        tx.appendChild(l1);
        const l2 = el("small", "mj-sug-l2");
        if (p.logo) { const lg = el("img", "mj-sug-crest"); lg.src = p.logo; lg.alt = ""; l2.appendChild(lg); }
        l2.appendChild(document.createTextNode(p.team || ""));
        tx.appendChild(l2);
        const rt = el("span", "mj-sug-r");
        if (p.value) rt.appendChild(el("b", null, money(p.value) + " €"));
        const chg = hlChange(p);
        if (chg) rt.appendChild(el("small", chg > 0 ? "up" : "down", (chg > 0 ? "▲ +" : "▼ −") + formatDots(Math.abs(chg)) + " €"));
        tx.appendChild(rt);
        const l3 = el("span", "mj-sug-l3");
        const st = String(p.status || "");
        if (st === "redcard") l3.appendChild(el("i", "bad", "Sancionado 🟥"));
        else if (st.indexOf("injured") === 0) l3.appendChild(el("i", "bad", "Lesionado ❌"));
        else if (st === "doubt") l3.appendChild(el("i", "mid", "Duda 🟠"));
        if (Number(p.avg) > 0) l3.appendChild(el("i", null, "Media " + Number(p.avg).toFixed(1).replace(".", ",") + " pts"));
        if (p.prob != null) l3.appendChild(el("i", null, p.prob + "% de jugar"));
        const fl = (p.fitness || []).slice(-5);
        if (fl.length) l3.appendChild(el("i", null, "Últimos: " + fl.map((x) => Number(x) || 0).join(" · ")));
        if (l3.childNodes.length) tx.appendChild(l3);
        r.appendChild(tx);
        r.addEventListener("mousedown", (e) => e.preventDefault());
        r.addEventListener("click", () => openFicha(p)); try { r.dataset.pid = p.id || ""; } catch (e) {}
        sug.appendChild(r);
      });
      sug.hidden = false;
    };
    searchEl.addEventListener("input", upd);
  }
  if (searchEl) searchEl.addEventListener("input", () => { const y = window.scrollY; shown = 18; renderGrid(); if (window.scrollY !== y) window.scrollTo(0, y); });
  bind("mjRole", "change");
  document.querySelectorAll("#mxPrice .mx-chip").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#mxPrice .mx-chip").forEach((x) => x.classList.toggle("active", x === b));
    rangeMin = Number(b.dataset.min) || 0; rangeMax = Number(b.dataset.max) || Infinity;
    shown = 18; renderGrid();
  }));
  document.querySelectorAll("#mxRole .mx-chip").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#mxRole .mx-chip").forEach((x) => x.classList.toggle("active", x === b));
    const sel = $("mjRole"); if (sel) { sel.value = b.dataset.role || ""; sel.dispatchEvent(new Event("change")); }
  }));
  document.querySelectorAll("#mxProb .mx-chip").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("#mxProb .mx-chip").forEach((x) => x.classList.toggle("active", x === b));
    probSel = b.dataset.prob || "";
    const y = window.scrollY; shown = 18; renderGrid(); if (window.scrollY !== y) window.scrollTo(0, y);
  }));

  const estadoSel = $("estadoSel"); if (estadoSel) estadoSel.addEventListener("change", renderEstado);
  const teamSel = $("mjTeam"); if (teamSel) teamSel.addEventListener("change", () => { syncClubActive(); shown = 18; renderGrid(); });

  document.addEventListener("cx:news", (e) => {
    const d = e.detail || {};
    switchTab("noticias");
    openNoticiaInline(d.link, d.title);
  });

  document.addEventListener("cx:once", (e) => {
    const d = e.detail || {};
    if (!d.home || !d.away) return;
    location.href = "/fantasy/guiafantasy/partido/" + matchSlug(d.home, d.away) + (d.jornada ? "?j=" + encodeURIComponent(d.jornada) : "");
  });

  // El cambio de pestaña deslizando con el dedo se quitó: en móvil daba
  // saltos sin querer al hacer scroll. Las pestañas se cambian con su botón.

  (async function initUserChip() {
    const ub = $("userBox");
    if (!ub) return;
    try {
      const d = await (await fetch(API + "/me", { cache: "no-store" })).json();
      const name = d && d.user && d.user.name;
      if (!name) return;
      const parts = String(name).trim().split(/\s+/).filter(Boolean);
      const ini = (parts.length <= 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
      ub.hidden = false;
      const chip = el("button", "user-chip"); chip.type = "button";
      chip.appendChild(el("span", "user-avatar", ini));
      chip.appendChild(el("span", "user-name", name));
      chip.appendChild(el("span", "user-caret", "▾"));
      const menu = el("div", "user-menu");
      const exit = el("button", "user-menu-exit", "Salir"); exit.type = "button";
      exit.addEventListener("click", async () => { try { await fetch(API + "/logout", { method: "POST" }); } catch (e) {} location.reload(); });
      menu.appendChild(exit);
      ub.appendChild(chip); ub.appendChild(menu);
      chip.addEventListener("click", (e) => { e.stopPropagation(); menu.classList.toggle("open"); });
      document.addEventListener("click", (e) => { if (!ub.contains(e.target)) menu.classList.remove("open"); });
      // Aviso del vigilante de futbolfantasy.com: solo para Edu (admin), y
      // solo lee el último resultado guardado (no dispara las 20
      // comprobaciones al vuelo) — eso lo hace el cron semanal.
      if (d.admin) {
        try {
          const h = await (await fetch(API + "/ff-health", { cache: "no-store" })).json();
          // Resumen de fallos: una línea corta por fuente. Al abrir el menú se marca como leído
          // y solo vuelve a avisar si aparece un fallo nuevo (o el mismo tras haberse arreglado).
          const fails = [];
          if (h && h.broken && h.broken.length) fails.push("FutbolFantasy sin datos de: " + h.broken.join(", "));
          if (h && h.issues && h.issues.length) h.issues.forEach((it) => fails.push(it.detail || ("Fallo en " + it.source)));
          const sig = fails.join("|");
          let seenSig = "";
          try { seenSig = localStorage.getItem("seen_fail_sig") || ""; } catch (e) {}
          if (!fails.length && seenSig) { try { localStorage.removeItem("seen_fail_sig"); } catch (e) {} }
          let freshNames = [];
          if (h && h.newAccounts && h.newAccounts.length) {
            // Se avisa una sola vez por cuenta (se recuerda en este dispositivo, al abrir el menú).
            let seen = [];
            try { seen = JSON.parse(localStorage.getItem("seen_new_accounts") || "[]"); } catch (e) {}
            freshNames = h.newAccounts.map((a) => a.name).filter((n) => seen.indexOf(n) < 0);
          }
          const unreadFail = !!fails.length && sig !== seenSig;
          if (fails.length || freshNames.length) {
            const av = chip.querySelector(".user-avatar");
            if (av && (unreadFail || freshNames.length)) av.classList.add("has-alert");
            const box = el("div", "user-menu-alerts");
            if (fails.length) {
              box.appendChild(el("p", "uma-h", "Fallos de fuentes (" + fails.length + ")"));
              fails.forEach((t) => box.appendChild(el("p", "uma-l", t)));
            }
            if (freshNames.length) box.appendChild(el("p", "uma-l", "Cuenta nueva: " + freshNames.join(", ")));
            menu.insertBefore(box, menu.firstChild);
            chip.addEventListener("click", () => {
              if (!menu.classList.contains("open")) return;
              try { if (fails.length) localStorage.setItem("seen_fail_sig", sig); } catch (e) {}
              if (freshNames.length) { try { const seen = JSON.parse(localStorage.getItem("seen_new_accounts") || "[]"); localStorage.setItem("seen_new_accounts", JSON.stringify(seen.concat(freshNames))); } catch (e) {} freshNames = []; }
              if (av) av.classList.remove("has-alert");
            });
          }
        } catch (e) {}
      }
    } catch (e) {}
  })();

/* ---------- Pestaña Plantillas: lista de jugadores filtrable por club y posición ---------- */
  async function initPlantillas() {
    if (pltInit) return;
    pltInit = true;
    try {
      let players = all && all.length > 100 ? all : null;
      if (!players) { const d = await (await fetch(API + "/mercado")).json(); players = d.players || []; }
      pltPlayers = players;
    } catch (e) { pltInit = false; const l = $("pltList"); if (l) l.innerHTML = "<p class='muted'>No se pudo cargar la lista.</p>"; return; }
    pltLoadState();
    renderPltControls();
    renderPltList();
  }
  const PLT_PER = [["chg7", "7 días"], ["chg30", "30 días"], ["chgAll", "Temporada"]];
  function pltSave() { try { sessionStorage.setItem("pltState", JSON.stringify({ c: pltClub, p: pltPos, s: pltSort, d: pltDir, per: pltPeriod, n: pltShown, mn: pltMin })); } catch (e) {} }
  function pltLoadState() {
    try {
      const s = JSON.parse(sessionStorage.getItem("pltState") || "null");
      if (!s) return;
      pltClub = s.c || ""; pltPos = s.p || ""; pltSort = s.s || "points"; pltDir = s.d === 1 ? 1 : -1; pltPeriod = s.per || "chg7"; pltShown = Number(s.n) > 0 ? Math.min(Number(s.n), 400) : 40; pltMin = MQ[s.mn] ? s.mn : "";
    } catch (e) {}
  }
  function pltRerender() { pltShown = 40; renderPltControls(); renderPltList(); }
  function pltBtn(label, on, fn, cls) {
    const b = el("button", "plt-btn" + (cls ? " " + cls : "") + (on ? " on" : ""), label); b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function renderPltControls() {
    const clubs = $("pltClubs"), pos = $("pltPos"), sort = $("pltSort"), per = $("pltPeriod");
    if (!clubs) return;
    const keep = clubs.scrollLeft;
    clubs.innerHTML = "";
    clubs.appendChild(pltBtn("Todos", !pltClub, () => { pltClub = ""; pltRerender(); }, "plt-all"));
    const seen = {};
    pltPlayers.forEach((p) => { if (p.team && !seen[p.team]) seen[p.team] = p.logo || ""; });
    Object.keys(seen).sort((a, b) => a.localeCompare(b)).forEach((t) => {
      const b = pltBtn("", pltClub === t, () => { pltClub = pltClub === t ? "" : t; pltRerender(); }, "plt-club"); b.title = t;
      if (seen[t]) { const im = el("img"); im.src = seen[t]; im.alt = t; im.loading = "lazy"; b.appendChild(im); } else b.textContent = t.slice(0, 3);
      clubs.appendChild(b);
    });
    clubs.scrollLeft = keep;
    if (!keep) { const onb = clubs.querySelector(".plt-club.on"); if (onb) clubs.scrollLeft = Math.max(0, onb.offsetLeft - 60); }
    pltArrows();
    pos.innerHTML = "";
    [["", "Todos"], ["portero", "Portero"], ["defensa", "Defensa"], ["centrocampista", "Medio"], ["delantero", "Delantero"]].forEach((x) => {
      pos.appendChild(pltBtn(x[1], pltPos === x[0], () => { pltPos = x[0]; pltRerender(); }));
    });
    sort.innerHTML = "";
    sort.appendChild(el("span", "plt-lbl", "Ordenar"));
    [["points", "Puntos"], ["value", "Precio"], ["avg", "Media"], ["rise", "Subidas"]].forEach((x) => {
      const on = pltSort === x[0];
      sort.appendChild(pltBtn(x[1] + (on ? (pltDir < 0 ? " ↓" : " ↑") : ""), on, () => {
        if (pltSort === x[0]) pltDir = -pltDir; else { pltSort = x[0]; pltDir = -1; }
        pltRerender();
      }));
    });
    const mn = $("pltMins");
    if (mn) {
      mn.innerHTML = "";
      mn.appendChild(el("span", "plt-lbl", "Minutos"));
      QUICKS.filter(([k]) => MQ[k]).forEach(([k, lab]) => {
        mn.appendChild(pltBtn(lab, pltMin === k, () => { pltMin = pltMin === k ? "" : k; pltRerender(); }));
      });
    }
    per.innerHTML = "";
    per.hidden = pltSort !== "rise";
    if (pltSort === "rise") {
      PLT_PER.forEach((x) => per.appendChild(pltBtn(x[1], pltPeriod === x[0], () => { pltPeriod = x[0]; pltRerender(); }, "plt-per-b")));
    }
  }
  function pltArrows() {
    const c = $("pltClubs"), w = $("pltClubWrap");
    if (!c || !w) return;
    w.classList.toggle("can-l", c.scrollLeft > 4);
    w.classList.toggle("can-r", c.scrollLeft + c.clientWidth < c.scrollWidth - 4);
  }
  (function pltStickyTop() {
    const set = () => {
      // Cabecera de la lista de Mercado: pegada bajo la barra de cristal en escritorio; en el móvil la barra va abajo
      const gd = document.querySelector(".gd");
      if (!gd) return;
      const fija = getComputedStyle(gd).position === "fixed";
      const top = fija ? (window.innerWidth <= 640 ? 68 : 0) : gd.offsetHeight + 16;
      document.documentElement.style.setProperty("--plt-top", top + "px");
    };
    set(); window.addEventListener("resize", set); window.addEventListener("load", set);
  })();
  (function pltBindArrows() {
    const c = $("pltClubs"), w = $("pltClubWrap");
    if (!c || !w) return;
    c.addEventListener("scroll", pltArrows, { passive: true });
    window.addEventListener("resize", pltArrows);
    w.querySelectorAll(".plt-arrow").forEach((a) => a.addEventListener("click", () => {
      c.scrollBy({ left: (a.dataset.dir === "l" ? -1 : 1) * Math.max(160, c.clientWidth * 0.7), behavior: "smooth" });
    }));
  })();
  function pltBuildRow(p, o) {
      const row = el("div", "plt-row"); row.addEventListener("click", () => openFicha(p)); try { row.dataset.pid = p.id || ""; } catch (e) {}
      row.addEventListener("pointerdown", () => { try { fetch(API + "/jugador?id=" + encodeURIComponent(p.id) + "&fast=1").catch(() => {}); } catch (e) {} }, { passive: true }); // calienta la ficha mientras se pulsa
      const ph = el("div", "plt-ph");
      const inn = el("div", "plt-in");
      if (p.photo) { const im = el("img"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); inn.appendChild(im); }
      ph.appendChild(inn);
      posRingCls(ph, p.role, p.role2);
      const wrap = el("div", "plt-phw");
      wrap.appendChild(ph);
      if (p.logo) { const lg = el("img", "plt-crest"); lg.src = p.logo; lg.alt = ""; lg.loading = "lazy"; clubLink(lg, p.team); wrap.appendChild(lg); }
      const rst = statusInfo(p.status);
      if (rst) wrap.appendChild(el("span", "plt-st " + rst.cls, rst.label));
      if (p.prob != null) { const pb = el("span", "plt-prob", p.prob + "%"); pb.title = "Probabilidad de jugar: " + p.prob + "%"; wrap.appendChild(pb); }
      const phc = el("div", "plt-phc");
      phc.appendChild(wrap);
      const rb = roleBadge(p.role), rb2 = roleBadge(p.role2);
      if (rb) {
        const pill = el("span", "plt-pill posb posb-" + posCls(p.role), rb + (rb2 ? " · " + rb2 : ""));
        splitBadge(pill);
        phc.appendChild(pill);
      }
      row.appendChild(phc);
      const mid = el("div", "plt-mid");
      if (o.tag) mid.appendChild(el("div", "plt-tag " + o.tag[0], o.tag[1]));
      const nm = el("div", "plt-nm");
      nm.appendChild(el("span", "plt-name", p.name));
      { const tg = tocTag(p); if (tg) nm.appendChild(tg); }
      mid.appendChild(nm);
      mid.appendChild(el("div", "plt-val", money(p.value) + " €"));
      const chg = o.chg;
      const t = chg > 0 ? "▲ " + formatDots(chg) + " €" : chg < 0 ? "▼ " + formatDots(-chg) + " €" : "—";
      mid.appendChild(el("div", "plt-chg " + (chg > 0 ? "up" : chg < 0 ? "down" : "flat"), t));
      row.appendChild(mid);
      const side = el("div", "plt-side");
      const fit = el("div", "plt-fit");
      const f = (p.fit || p.fitness || []).slice(-5);
      for (let k = 0; k < f.length; k++) {
        const idx = f.length - 1 - k;
        const raw = f[idx];
        const ok = !(raw === null || raw === undefined || raw === "" || raw === "-" || raw === "–");
        const v = Math.round(Number(raw) || 0);
        const j = jLab(p.team, f.length, k);
        const cls = !ok ? " zero" : v >= 6 ? " hi" : v >= 4 ? " mid" : v > 0 ? " lo" : v < 0 ? " neg" : " z0";
        const cell = el("span", "racha-chip" + cls);
        if (j > 0) cell.appendChild(el("i", null, "J" + j));
        cell.appendChild(el("b", null, ok ? String(v) : "–"));
        fit.insertBefore(cell, fit.firstChild);
      }
      const lj = liveJ[teamCanon(p.team)];
      if (lj) {
        const cell = el("span", "racha-chip live"); cell.title = "Partido en juego";
        cell.appendChild(el("i", null, "J" + lj)); cell.appendChild(el("b", null, "●"));
        fit.appendChild(cell);
      }
      side.appendChild(fit);
      row.appendChild(side);
      if (o.why) { row.classList.add("has-why"); row.appendChild(el("div", "plt-why", o.why)); }
      const rt = el("div", "plt-rt");
      const pts = el("div", "plt-pts"); pts.appendChild(el("b", null, String(Number(p.points) || 0))); pts.appendChild(el("small", null, "PTS"));
      const avg = el("div", "plt-avg"); avg.appendChild(el("b", null, (Number(p.avg) || 0).toFixed(1).replace(".", ","))); avg.appendChild(el("small", null, "MEDIA"));
      rt.appendChild(pts); rt.appendChild(avg);
      row.appendChild(rt);
      return row;
  }
  function renderPltList() {
    const box = $("pltList");
    if (!box) return;
    pltSave();
    const rise = pltSort === "rise";
    const key = rise ? pltPeriod : pltSort;
    let list = pltPlayers.filter((p) => (!pltClub || p.team === pltClub) && (!pltPos || String(p.role || "").toLowerCase() === pltPos));
    list = list.slice().sort((a, b) => pltDir * ((Number(a[key]) || 0) - (Number(b[key]) || 0)));
    box.innerHTML = "";
    const mq = MQ[pltMin];
    if (mq) {
      if (!minsMap && !minsLoading && !minsFail) loadMinutos();
      if (!minsMap) { box.appendChild(el("p", "muted", minsFail ? "Sin datos de minutos ahora mismo." : "Cargando minutos…")); return; }
      list = list.filter((p) => { const m = minsOf(p); return m && mq.test(m); }).sort((a, b) => mq.sort(minsOf(a), minsOf(b)));
    }
    if (!list.length) { box.appendChild(el("p", "muted", "Sin jugadores.")); return; }
    const j0 = pltPlayers.reduce((m, p) => Math.max(m, Number(p.matches) || 0), 0);
    list.slice(0, pltShown).forEach((p) => {
      const mm = mq ? minsOf(p) : null;
      box.appendChild(pltBuildRow(p, { chg: Number(rise ? p[pltPeriod] : p.change) || 0, why: mm ? mq.line(mm) : "" }));
    });
    if (list.length > pltShown) {
      const more = el("button", "btn-ghost market-more", "Ver más (" + (list.length - pltShown) + ")"); more.type = "button";
      more.addEventListener("click", () => { pltShown += 40; renderPltList(); });
      box.appendChild(more);
    }
  }

/* ---------- Jugadores rentables: la lista completa de calidad-precio (la de Destacados, sin el tope de 6) ---------- */
  async function initRentables() {
    if (rtbInit) { renderRentControls(); renderRentables(); return; }
    rtbInit = true;
    if (!(all && all.length)) {
      try { const d = await (await fetch(API + "/mercado")).json(); if (Array.isArray(d.players)) all = d.players; if (d.updatedAt) lastMarketAt = d.updatedAt; } catch (e) {}
    }
    if (!(all && all.length)) { rtbInit = false; const l = $("rtbList"); if (l) l.innerHTML = "<p class='muted'>No se pudo cargar la lista.</p>"; return; }
    try { ensurePlayedJ(); } catch (e) {}
    renderRentControls();
    renderRentables();
  }
  function rtbRerender() { rtbShown = 40; renderRentControls(); renderRentables(); }
  function rtbChip(label, on, fn, cls) {
    const b = el("button", cls + (on ? " on" : ""), label); b.type = "button";
    b.addEventListener("click", fn);
    return b;
  }
  function renderRentControls() {
    const pos = $("rtbPos"), pr = $("rtbPrice");
    if (!pos || !pr) return;
    const own = $("rtbOwn"); if (own) own.remove(); // sin selector Libres / Con dueño (pedido de Edu 07/12/2026)
    pos.innerHTML = "";
    [["", "Todos"], ["portero", "Porteros"], ["defensa", "Defensas"], ["centrocampista", "Medios"], ["delantero", "Delanteros"]].forEach((x) => {
      pos.appendChild(rtbChip(x[1], rtbPos === x[0], () => { rtbPos = x[0]; rtbRerender(); }, "rtb-tab"));
    });
    pr.innerHTML = "";
    const steps = [2e6, 5e6, 10e6, 20e6, 30e6, 50e6, Infinity];
    const top = el("div", "rtb-ptop");
    top.appendChild(el("span", "rtb-pk", "Precio máximo"));
    const lab = el("b", "rtb-plab");
    top.appendChild(lab);
    const rg = el("input"); rg.type = "range"; rg.min = 0; rg.max = steps.length - 1; rg.step = 1;
    rg.value = steps.indexOf(rtbMax) < 0 ? steps.length - 1 : steps.indexOf(rtbMax);
    const txt = () => { const v = steps[+rg.value]; lab.textContent = v === Infinity ? "Sin límite" : "Hasta " + (v / 1e6) + " M€"; };
    rg.setAttribute("aria-label", "Precio máximo"); rg.className = "rtb-range"; txt();
    rg.addEventListener("input", txt);
    rg.addEventListener("change", () => { rtbMin = 0; rtbMax = steps[+rg.value]; rtbShown = 40; renderRentables(); });
    const tk = el("div", "rtb-ticks");
    steps.forEach((v) => tk.appendChild(el("span", null, v === Infinity ? "∞" : String(v / 1e6))));
    pr.appendChild(top); pr.appendChild(rg); pr.appendChild(tk);
  }
  // Fila de jugador rentable: la usan la pestaña "Jugadores rentables" y la sección de Inicio.
  function rtbRow(p, i, top, o) {
    o = o || {};
    const row = el("button", "rtb-row" + (i < 3 ? " top" : "")); row.type = "button";
    row.addEventListener("click", () => openFicha(p)); try { row.dataset.pid = p.id || ""; } catch (e) {}
    row.addEventListener("pointerdown", () => { try { fetch(API + "/jugador?id=" + encodeURIComponent(p.id) + "&fast=1").catch(() => {}); } catch (e) {} }, { passive: true });
    row.appendChild(el("span", "rtb-n", String(i + 1)));
    const ph = el("span", "rtb-ph");
    const inn = el("span", "rtb-in");
    if (p.photo) { const im = el("img"); im.src = p.photo; im.alt = ""; im.loading = "lazy"; im.addEventListener("error", () => im.remove()); inn.appendChild(im); }
    ph.appendChild(inn);
    posRingCls(ph, p.role, p.role2);
    row.appendChild(ph);
    const body = el("span", "rtb-body");
    const l1 = el("span", "rtb-l1");
    l1.appendChild(el("span", "rtb-name", p.name));
    if (p.logo) { const lg = el("img", "rtb-crest"); lg.src = p.logo; lg.alt = ""; lg.loading = "lazy"; l1.appendChild(lg); }
    body.appendChild(l1);
    const rb = roleBadge(p.role), rb2 = roleBadge(p.role2);
    if (rb) l1.appendChild(el("span", "rtb-pos", rb + (rb2 ? "/" + rb2 : "")));
    { const tg = tocTag(p); if (tg) l1.appendChild(tg); }
    const l2 = el("span", "rtb-l2");
    if (o.cl) {
      // Con dueño: lo que se paga es la cláusula (dato de Futmondo); el valor queda al lado, en pequeño.
      l2.appendChild(el("b", "rtb-price", rtbM(o.cl.price) + " M"));
      l2.appendChild(el("small", "rtb-clk", "cláusula"));
      const lock = o.cl.unlock && new Date(o.cl.unlock).getTime() > Date.now();
      if (lock) l2.appendChild(el("small", "rtb-lock", "bloqueada hasta " + fmtDiaCorto(o.cl.unlock)));
    } else l2.appendChild(el("b", "rtb-price", money(p.value) + " €"));
    // Cuándo subió: cambio de hoy (último movimiento de Futmondo) y de la última semana
    const rtbK = (v) => (v > 0 ? "+" : "−") + (Math.abs(v) >= 1e6 ? (Math.abs(v) / 1e6).toFixed(1).replace(".", ",") + "M" : Math.round(Math.abs(v) / 1e3) + "k");
    // En su propia línea: al lado del precio no cabían a 390 px y la cifra salía cortada ("+211" en vez de "+211k").
    const lc = el("span", "rtb-chg");
    if (o.cl) lc.appendChild(el("span", "rtb-vsm", "valor " + rtbM(p.value) + " M"));
    [[p.chg1, "hoy"], [p.chg7, "7 días"]].forEach((c) => {
      if (c[0] == null || c[0] === "") return;
      const v = Number(c[0]) || 0;
      if (!v) return;
      const sp = el("span", v > 0 ? "rtb-up" : "rtb-dn", rtbK(v));
      sp.appendChild(el("small", "rtb-when", " " + c[1]));
      lc.appendChild(sp);
    });
    // Previsión a 3 días (misma regla que previsionValor en functions/_lib/analitica.mjs, comprobada con los valores reales):
    // si hoy se mueve 100.000 € o más y ayer fue en el mismo sentido, en 3 días se mueve al menos lo mismo que hoy (8 de cada 10 veces).
    { const h = Number(p.chg1) || 0, ay = p.chg2 != null && p.chg2 !== "" ? (Number(p.chg2) || 0) - h : 0;
      if (Math.abs(h) >= 100000 && h * ay > 0) {
        let mn = Math.floor(Math.abs(h) / 10000) * 10000;
        if (h < 0) mn = Math.min(mn, Math.floor(((Number(p.value) || 0) - 1000000) / 10000) * 10000);
        if (mn >= 50000) {
          const pv = el("span", "rtb-pred " + (h > 0 ? "up" : "dn"));
          pv.appendChild(el("small", "rtb-pk", "Previsión 3 días"));
          pv.appendChild(document.createTextNode((h > 0 ? "▲ más de +" : "▼ más de −") + rtbK(mn).replace(/^[+−]/, "")));
          pv.title = "Previsión: se cumple 8 de cada 10 veces. Lleva racha y en 3 días suele moverse al menos lo mismo que hoy.";
          lc.appendChild(pv);
        }
      } }
    body.appendChild(l2);
    if (lc.firstChild) body.appendChild(lc);
    const l3 = el("span", "rtb-l3");
    [[Number(p.points) || 0, "pts"], [(Number(p.avg) || 0).toFixed(1).replace(".", ","), "media"], [Number(p.matches) || 0, "part."]].forEach((s) => {
      const c = el("span", "rtb-st"); c.appendChild(el("b", null, String(s[0]))); c.appendChild(el("small", null, s[1])); l3.appendChild(c);
    });
    body.appendChild(l3);
    const rv = o.dueno ? (o.cl ? p._rc : null) : p._r;
    const bar = el("span", "rtb-bar"); const fill = el("i"); fill.style.width = (rv != null ? Math.max(6, Math.round(rv / top * 100)) : 0) + "%"; bar.appendChild(fill);
    body.appendChild(bar);
    row.appendChild(body);
    const r = el("span", "rtb-r");
    r.appendChild(el("b", null, rv != null ? rv.toFixed(2).replace(".", ",") : (o.wait ? "…" : "—")));
    r.appendChild(el("small", null, "pts/M"));
    row.appendChild(r);
    return row;
  }
  // Cláusulas de los jugadores con dueño (Futmondo, `clausula-info`, de 16 en 16) y mi plantilla (`mios`), una vez por visita.
  const rtbM = (v) => (Number(v) / 1e6).toFixed(1).replace(".", ",");
  let rtbCl = {}, rtbClBusy = false, rtbMine = null;
  async function rtbLoadClausulas(ids) {
    const need = ids.filter((id) => !(id in rtbCl));
    if (rtbClBusy || (!need.length && rtbMine)) return;
    rtbClBusy = true;
    try {
      if (!rtbMine) {
        try { const m = await (await fetch(API + "/mios")).json(); const mm = {}; ((m && m.mios) || []).forEach((x) => { mm[String(x.id)] = 1; }); rtbMine = mm; } catch (e) { rtbMine = {}; }
      }
      for (let i = 0; i < need.length; i += 16) {
        const part = need.slice(i, i + 16);
        try {
          const r = await (await fetch(API + "/clausula-info?ids=" + part.map(encodeURIComponent).join(","))).json();
          ((r && r.info) || []).forEach((x) => { const id = String(x.key || "").replace(/^id:/, ""); if (Number(x.price) > 0) rtbCl[id] = { price: Number(x.price), unlock: x.unlock || "" }; });
        } catch (e) {}
        part.forEach((id) => { if (!(id in rtbCl)) rtbCl[id] = null; }); // sin dato: no se inventa, sale "—"
      }
    } finally { rtbClBusy = false; }
    if (rtbInit && rtbOwn === "dueno") renderRentables();
  }
  function renderRentablesDueno(box, sub, base) {
    const ids = base.map((p) => String(p.id));
    const wait = !rtbMine || ids.some((id) => !(id in rtbCl));
    if (wait) rtbLoadClausulas(ids);
    let list = base.filter((p) => !(rtbMine && rtbMine[String(p.id)])).map((p) => {
      const cl = rtbCl[String(p.id)] || null;
      return Object.assign({}, p, { _cl: cl, _rc: cl ? (Number(p.avg) || 0) / (cl.price / 1e6) : null });
    });
    if (!wait) list.sort((a, b) => (b._rc == null ? -1 : b._rc) - (a._rc == null ? -1 : a._rc));
    const cost = (p) => (p._cl ? p._cl.price : Number(p.value));
    list = list.filter((p) => (!rtbPos || String(p.role || "").toLowerCase() === rtbPos) && (rtbMax === Infinity || cost(p) <= rtbMax));
    if (sub) sub.textContent = "Media por millón de cláusula" + (lastMarketAt ? " · " + horaTxt(lastMarketAt) : "") + " · " + list.length + (list.length === 1 ? " jugador" : " jugadores");
    box.innerHTML = "";
    if (!list.length) { box.appendChild(el("p", "rtb-empty", "Sin jugadores con estos filtros ahora mismo.")); return; }
    const top = list.reduce((m, p) => Math.max(m, p._rc || 0), 0) || 1;
    list.slice(0, rtbShown).forEach((p, i) => box.appendChild(rtbRow(p, i, top, { dueno: true, cl: p._cl, wait: wait })));
    if (list.length > rtbShown) {
      const more = el("button", "rtb-more", "Ver más (" + (list.length - rtbShown) + ")"); more.type = "button";
      more.addEventListener("click", () => { rtbShown += 40; renderRentables(); });
      box.appendChild(more);
    }
  }
  function renderRentables() {
    const box = $("rtbList");
    if (!box) return;
    const sub = $("rtbSub");
    if (sub) sub.textContent = "Puntos de media por cada millón" + (lastMarketAt ? " · " + horaTxt(lastMarketAt) : "");
    const full = bestValue(Infinity); // todos los rentables, libres y con dueño juntos
    const top = full.length ? full[0]._r : 1;
    const list = full.filter((p) => (!rtbPos || String(p.role || "").toLowerCase() === rtbPos) && Number(p.value) >= rtbMin && (rtbMax === Infinity || Number(p.value) <= rtbMax));
    if (sub) sub.textContent += " · " + list.length + (list.length === 1 ? " jugador" : " jugadores");
    box.innerHTML = "";
    if (!list.length) { box.appendChild(el("p", "rtb-empty", "Sin jugadores con estos filtros ahora mismo.")); return; }
    list.slice(0, rtbShown).forEach((p, i) => box.appendChild(rtbRow(p, i, top)));
    if (list.length > rtbShown) {
      const more = el("button", "rtb-more", "Ver más (" + (list.length - rtbShown) + ")"); more.type = "button";
      more.addEventListener("click", () => { rtbShown += 40; renderRentables(); });
      box.appendChild(more);
    }
  }

  // Noticias al día: la web mira cada 20 s (solo con la pestaña a la vista) y repinta SOLO si hay algo nuevo,
  // para que salga a la vez que el aviso de Telegram, tanto en Inicio como en Noticias.
  (function noticiasAlDia() {
    const firma = (d) => ((d && d.noticias) || []).slice(0, 40).map((x) => (x.link || "") + "|" + (x.title || "") + "|" + (x.thumb || "")).join("~");
    let busy = false;
    const mira = async () => {
      if (busy || document.hidden || !lastNews) return;
      busy = true;
      try {
        const r = await fetch(API + "/noticias", { cache: "no-store" });
        const d = await r.json();
        if (d && d.noticias && d.noticias.length && firma(d) !== firma(lastNews)) { renderNews(d); updateNewsFilter(); }
      } catch (e) {}
      busy = false;
    };
    setInterval(mira, 20000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) mira(); });
    // Al abrir la web se pinta primero lo guardado (swr.js) y, si detrás llega algo nuevo, se repinta al momento
    document.addEventListener("cx:swr", (ev) => { if (/\/noticias(\?|$)/.test((ev.detail && ev.detail.url) || "")) mira(); });
  })();
  loadNoticias();
  load();
})();
