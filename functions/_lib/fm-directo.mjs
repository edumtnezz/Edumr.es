// Directo de LaLiga desde Futmondo (06/12/2026): sustituye a FotMob (401 desde el 1/12/2026).
// /2/match/bydate da marcador, estado (st) y minuto (info.min) de los partidos de hoy y alrededores.
// Futmondo a veces deja un partido PARADO (Villarreal–Real Sociedad 5/12: «Second Half 83'» 2-1 cuando acabó 3-1),
// así que un partido «en juego» solo vale si su ficha (fetchmatch) se actualizó hace poco (uAt).

export const FRESCO_MS = 5 * 60 * 1000;
// Ningún partido acaba antes de 100 min desde su hora de saque (45 + 15 de descanso + 45 + añadido).
export const FIN_MIN_MS = 100 * 60 * 1000;

// Estado de Futmondo → nuestro estado. null = no empezado o desconocido.
// OJO (06/12/2026): se compara el texto ENTERO. Con «^F» el «First Half» (primera parte) salía como «final» y todo
// partido aparecía FINALIZADO y «pendiente de puntos» durante sus primeros 45 minutos.
export function estadoFm(st) {
  const s = String(st || "").trim();
  if (!s || /^(NS|Not Started|Postponed|Cancel|Suspend|Abandon|Interrupt)/i.test(s)) return null;
  if (/^(F|FT|AET|Pen|Pens|Penalties|Final|Finished|Full ?Time|Ended|After Extra Time|After Penalties)$/i.test(s)) return "final";
  if (/^(HT|Half ?Time|Break)$/i.test(s)) return "descanso";
  return "live";
}

// «1ª parte» / «2ª parte» / «Prórroga» según el estado de Futmondo. Su minuto (info.min) NO se usa: el 06/12/2026 se quedó
// en 28' con el Athletic–Madrid ya en el 44' (la ficha sí se actualiza, el minuto no).
export function periodoFm(st) {
  const s = String(st || "").trim();
  if (/^(First Half|1H|1st Half)$/i.test(s)) return "1ª parte";
  if (/^(Second Half|2H|2nd Half)$/i.test(s)) return "2ª parte";
  if (/extra|overtime/i.test(s)) return "Prórroga";
  return "";
}

// ¿Puede haber terminado ya el partido? Con la hora de saque conocida, no antes de FIN_MIN_MS. Sin hora, se da por posible.
export function finCreible(info, now) {
  const ko = Date.parse(info && info.date);
  return !Number.isFinite(ko) || (now == null ? Date.now() : now) - ko >= FIN_MIN_MS;
}

// Etiqueta «1ª parte · Min. 23» con el texto REAL que da Comuniate (nunca se calcula con el reloj).
// Comuniate da el minuto corrido («47'») sin decir la parte. Con minuto > 45 y desde el saque sin tiempo para el descanso
// (menos de minuto + 10 min), sigue la 1ª parte en su prolongación: «1ª parte · Min. 45+2». El reloj solo desempata la parte.
// elapsedMs = ms desde el saque (null si no se conoce).
export function liveMinuteLabel(texts, elapsedMs) {
  const t = (texts || []).filter(Boolean).join(" ").trim();
  if (!t) return "";
  if (/descanso|half/i.test(t)) return "Descanso";
  const mm = t.match(/(\d{1,3})\s*(?:\+\s*(\d{1,2}))?\s*['’′]?/);
  const half = /1\s*[ªa]|primera/i.test(t) ? 1 : /2\s*[ªa]|segunda/i.test(t) ? 2 : 0;
  if (!mm && !half) return "";
  const base = mm ? Number(mm[1]) : 0;
  let h = half || (base > 45 ? 2 : 1);
  let mtxt = mm ? mm[1] + (mm[2] ? "+" + mm[2] : "") : "";
  if (!half && mm && !mm[2] && base > 45 && Number.isFinite(elapsedMs) && elapsedMs < (base + 10) * 60000) { h = 1; mtxt = "45+" + (base - 45); }
  return h + "ª parte" + (mm ? " · Min. " + mtxt : "");
}

// Dos marcadores «a - b» en directo: los goles solo suben, así que el que va más atrasado es el que no se ha actualizado.
// Gana el de más goles en total; si empatan o uno no se entiende, el primero.
export function marcadorMayor(a, b) {
  const t = (x) => { const q = String(x || "").match(/^\s*(\d+)\s*-\s*(\d+)\s*$/); return q ? Number(q[1]) + Number(q[2]) : -1; };
  return t(b) > t(a) ? b : a;
}

// Partido de la lista de Futmondo → { state, label, minute, score } con el mismo formato que usa /jornada.
// fresco: true si su ficha se actualizó hace menos de FRESCO_MS (solo cuenta para «en juego»/«descanso»).
export function liveDeFm(m, fresco, now) {
  if (!m || !m.h || !m.a) return null;
  const e = estadoFm(m.st);
  const hs = m.h.score, as = m.a.score;
  if (!e || !Number.isFinite(Number(hs)) || !Number.isFinite(Number(as)) || hs === null || as === null) return null;
  const score = Number(hs) + " - " + Number(as);
  if (e === "final") return finCreible(m.info, now) ? { state: "final", label: "FINALIZADO", minute: "", score } : null;
  if (!fresco) return null;
  if (e === "descanso") return { state: "live", label: "Descanso", minute: "Descanso", score };
  return { state: "live", label: "EN JUEGO", minute: periodoFm(m.st) || "EN JUEGO", score };
}

export function soloLaLiga(list) {
  return (list || []).filter((m) => m && m.league && m.league.dsc === "espana" && m.h && m.a);
}

// «433» → «4-3-3»
export function formacion(f) { const s = String(f || "").replace(/\D/g, ""); return s.length >= 2 ? s.split("").join("-") : ""; }

// Filas del campo a partir de la formación: [1, 4, 3, 3]. Si no cuadra con 11, null.
function filas(f) {
  const r = String(f || "").replace(/\D/g, "").split("").map(Number).filter((n) => n > 0);
  if (!r.length || r.reduce((a, b) => a + b, 0) !== 10) return null;
  return [1].concat(r);
}

const STATS = [
  ["possession_percentage", "Posesión", "%", "Ataque"], ["total_scoring_att", "Tiros totales", "", "Ataque"], ["ontarget_scoring_att", "Tiros a puerta", "", "Ataque"],
  ["total_corners", "Córners", "", "Ataque"], ["accurate_pass", "Pases precisos", "", "Juego"], ["saves", "Paradas", "", "Defensa"],
  ["total_fouls", "Faltas", "", "Disciplina"], ["total_yel_card", "Amarillas", "", "Disciplina"], ["redcard", "Rojas", "", "Disciplina"], ["total_offside", "Fueras de juego", "", "Disciplina"],
];

// Ficha de Futmondo (fetchmatch) + estadísticas (statistics) → el mismo formato «fm» que pinta la página del directo.
// fotos: { idFutmondo: urlFoto } del mercado. fresco: la ficha se actualizó hace poco (si no, un «en juego» no se da por bueno).
export function directoDeFm(match, statsMatch, fotos, fresco, now) {
  if (!match || !match.h || !match.a) return null;
  const e = estadoFm(match.st);
  // Un «final» antes de tiempo no es creíble: mejor nada que decir que terminó un partido que sigue.
  if (e === "final" && !finCreible(match.info, now)) return null;
  // Partido «en juego» con la ficha parada (no se actualiza desde hace rato): mejor nada que datos a medias.
  if ((e === "live" || e === "descanso") && !fresco) return null;
  const tl = (match.tl || []).slice().sort((x, y) => (x.t || 0) - (y.t || 0));
  const subIn = {}, subOut = {};
  tl.forEach((x) => { if (x.typ === "subs" && x.p1 && x.p2) { subIn[x.p1._id] = x.t; subOut[x.p2._id] = x.t; } });
  const lado = (s) => {
    const T = match[s], f = filas(T.f);
    const ps = (T.ps || []).filter((x) => x && x.p && x.s);
    const pl = (x) => {
      const d = x.s.data || {}, ev = [];
      for (let i = 0; i < (Number(d.goals) || 0); i++) ev.push("goal");
      for (let i = 0; i < (Number(d.goal_assist) || 0); i++) ev.push("assist");
      if (Number(d.red_card) > 0) ev.push("redCard"); else if (Number(d.yellow_card) > 0) ev.push("yellowCard");
      return { id: x.p._id, fid: x.p._id, n: String(x.p.name || "").trim(), img: (fotos && fotos[x.p._id]) || "", r: Number(d.rating) > 0 ? Number(d.rating) : null, ev, so: subOut[x.p._id] || 0, si: subIn[x.p._id] || 0, c: false, x: null, y: null, pos: Number(x.s.pos) || 0, min: Number(d.mins_played) || 0 };
    };
    const st = ps.filter((x) => x.s.st === "st").map(pl).sort((a, b) => a.pos - b.pos);
    if (f && st.length === 11 && st.every((q, i) => q.pos === i + 1)) {
      let k = 0;
      f.forEach((n, row) => { for (let i = 0; i < n; i++, k++) { st[k].y = f.length > 1 ? row / (f.length - 1) : 0; st[k].x = (i + 1) / (n + 1); } });
    }
    const sb = ps.filter((x) => x.s.st === "bc" || x.s.st === "b").map(pl).sort((a, b) => (b.si ? 1 : 0) - (a.si ? 1 : 0) || a.si - b.si);
    return { name: (T.t && T.t.n) || "", f: formacion(T.f), r: null, st, sb, co: "" };
  };
  const events = [];
  let hg = 0, ag = 0, propia = false;
  tl.forEach((x) => {
    const base = { t: Number(x.t) || 0, x: 0, h: !!x.h };
    if (x.typ === "goal") {
      const own = /own|propia/i.test(String(x.styp || "") + String(x.r || ""));
      if (own) propia = true;
      if (x.h) hg++; else ag++;
      events.push(Object.assign(base, { k: "goal", name: (x.p1 && x.p1.name) || "", own, pen: /pen/i.test(String(x.styp || "") + String(x.r || "")), assist: (x.p2 && x.p2.name) || "", sc: hg + " - " + ag }));
    } else if (x.typ === "booking") events.push(Object.assign(base, { k: "card", card: /red/i.test(x.styp || "") ? "Red" : "Yellow", name: (x.p1 && x.p1.name) || "" }));
    else if (x.typ === "subs" && x.p1 && x.p2) events.push(Object.assign(base, { k: "sub", inn: x.p1.name || "", out: x.p2.name || "" }));
  });
  // El marcador de cada gol solo se enseña si la suma cuadra con el marcador oficial y no hay goles en propia (no sabemos a qué lado los apunta Futmondo).
  const H = Number(match.h.score), A = Number(match.a.score);
  if (propia || hg !== H || ag !== A) events.forEach((ev) => { if (ev.k === "goal") ev.sc = ""; });
  const stats = [];
  const sh = statsMatch && statsMatch.h && statsMatch.h.ts, sa = statsMatch && statsMatch.a && statsMatch.a.ts;
  if (sh && sa) STATS.forEach(([k, l, u, g]) => { const a = sh[k], b = sa[k]; if (a && b && a.total != null && b.total != null) stats.push({ k, l, h: Number(a.total), a: Number(b.total), u, g }); });
  const fin = e === "final", vivo = (e === "live" || e === "descanso") && !!fresco;
  return {
    info: { date: (match.info && match.info.date) || "" }, form: null, h2h: null, next: [], potm: null, hl: null, table: null,
    lineup: { h: lado("h"), a: lado("a") },
    started: fin || vivo, finished: fin, halfs: null, lt: null, descanso: e === "descanso",
    min: 0, per: vivo && e === "live" ? periodoFm(match.st) : "",
    score: (fin || vivo) && Number.isFinite(H) && Number.isFinite(A) ? [H, A] : [null, null],
    events, stats, src: "Futmondo",
  };
}
