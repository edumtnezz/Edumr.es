// Ficha de partido, cambios y once oficial SOLO con Futmondo (16/12/2026: fuera Comuniate y FotMob, pedido de Edu).
// Entrada: la ficha de Futmondo (`/2/match/fetchmatch` → answer.match). Nada se inventa: si Futmondo no lo da, no sale.
import { estadoFm, finCreible } from "./fm-directo.mjs";

const POS = { portero: "PT", defensa: "DF", centrocampista: "MC", delantero: "DL" };

// Filas del campo: [1, 4, 2, 3, 1]. Si no suma 11, null.
function filas(f) {
  const r = String(f || "").replace(/\D/g, "").split("").map(Number).filter((n) => n > 0);
  if (!r.length || r.reduce((a, b) => a + b, 0) !== 10) return null;
  return [1].concat(r);
}
const nom = (p) => String((p && p.name) || "").replace(/\s+/g, " ").trim();
const lin = (x) => (x && x.p && x.s ? x : null);

// Once oficial de un lado: 11 titulares («st») con su hueco 1–11 y la formación. Si falta algo, null.
export function onceLado(T, fotos) {
  if (!T) return null;
  const f = filas(T.f);
  const st = (T.ps || []).map(lin).filter((x) => x && x.s.st === "st").sort((a, b) => Number(a.s.pos) - Number(b.s.pos));
  if (!f || st.length !== 11 || !st.every((x, i) => Number(x.s.pos) === i + 1)) return null;
  const pl = (x) => ({ id: x.p._id, name: nom(x.p), photo: (fotos && fotos[x.p._id]) || "" });
  const rows = []; let k = 0;
  f.forEach((n) => { rows.push(st.slice(k, k + n).map(pl)); k += n; });
  const out = { portero: rows[0], defensas: rows[1], delanteros: rows.length > 2 ? rows[rows.length - 1] : [], medios: rows.slice(2, -1).flat() };
  out.formation = out.defensas.length + "-" + out.medios.length + "-" + out.delanteros.length;
  out.forma = String(T.f || "").replace(/\D/g, "").split("").join("-");
  return out;
}

// Ficha para /detallepartido (mismo formato que antes): marcador, estado, goles y jugadores con sus iconos y puntos.
// ptsFn(po, data, role) → puntos de la liga o null.
export function detalleDeFm(match, home, away, ptsFn, now) {
  if (!match || !match.h || !match.a) return null;
  const e = estadoFm(match.st);
  const fin = e === "final" && finCreible(match.info, now);
  const empezado = fin || e === "live" || e === "descanso";
  const tl = (match.tl || []).slice().sort((x, y) => (Number(x.t) || 0) - (Number(y.t) || 0));
  const subIn = {}, subOut = {};
  tl.forEach((x) => { if (x.typ === "subs" && x.p1 && x.p2) { subIn[x.p1._id] = Number(x.t) || 0; subOut[x.p2._id] = Number(x.t) || 0; } });
  const goles = { h: [], a: [] };
  tl.forEach((x) => {
    if (x.typ !== "goal" || !x.p1) return;
    const own = /own|propia/i.test(String(x.styp || "") + String(x.r || ""));
    const pen = !own && /pen/i.test(String(x.styp || "") + String(x.r || ""));
    goles[x.h ? "h" : "a"].push({ text: nom(x.p1) + (pen ? " (p.)" : own ? " (p.p.)" : "") + " " + (Number(x.t) || 0) + "'" });
  });
  const jugadores = (T) => {
    const ps = (T.ps || []).map(lin).filter((x) => x && (x.s.st === "st" || x.s.st === "bc"));
    ps.sort((a, b) => (a.s.st === "st" ? 0 : 1) - (b.s.st === "st" ? 0 : 1) || (Number(a.s.pos) || 99) - (Number(b.s.pos) || 99));
    return ps.map((x) => {
      const d = x.s.data || {}, n = (k) => Number(d[k]) || 0, hl = [];
      for (let i = 0; i < n("goals"); i++) hl.push({ cls: "", ico: "fa fa-circle" });
      for (let i = 0; i < n("own_goals"); i++) hl.push({ cls: "danger", ico: "fa fa-circle" });
      for (let i = 0; i < n("att_pen_miss"); i++) hl.push({ cls: "", ico: "fa fa-arrow-circle-down" });
      for (let i = 0; i < n("goal_assist"); i++) hl.push({ cls: "", ico: "fa fa-arrow-right" });
      if (n("red_card") > 0) hl.push({ cls: "danger", ico: "fa fa-square" });
      else if (n("yellow_card") > 0) hl.push({ cls: "yellow", ico: "fa fa-square" });
      const si = subIn[x.p._id], so = subOut[x.p._id];
      if (si != null) hl.push({ cls: "", ico: "fa fa-sign-in" });
      if (so != null) hl.push({ cls: "", ico: "fa fa-sign-out" });
      const role = String(x.p.role || "").toLowerCase();
      const pts = empezado && ptsFn ? ptsFn(x.s.po, d, role) : null;
      return { id: x.p._id, pos: POS[role] || "", name: nom(x.p), pts: pts == null ? null : pts, hl, min: si != null ? String(si) : so != null ? String(so) : "" };
    });
  };
  const H = Number(match.h.score), A = Number(match.a.score);
  return {
    home, away, src: "Futmondo",
    score: empezado && Number.isFinite(H) ? H : null, scoreAway: empezado && Number.isFinite(A) ? A : null,
    state: fin ? "FINALIZADO" : e === "descanso" ? "DESCANSO" : e === "live" ? "EN JUEGO" : "",
    stadium: "", referee: "", cronista: "",
    goalsHome: empezado ? goles.h : [], goalsAway: empezado ? goles.a : [],
    homePlayers: empezado ? jugadores(match.h) : [], awayPlayers: empezado ? jugadores(match.a) : [],
  };
}

// Cambios, rojas y minuto de cada gol (para /cambios), con los minutos reales de Futmondo.
export function cambiosDeFm(match) {
  const out = { subs: [] };
  if (!match) return out;
  const tl = (match.tl || []).slice().sort((x, y) => (Number(x.t) || 0) - (Number(y.t) || 0));
  const gm = { home: [], away: [] }; let h = 0, a = 0, propia = false;
  tl.forEach((x) => {
    const min = Number(x.t) || 0;
    if (x.typ === "subs" && x.p1 && x.p2) out.subs.push({ min, x: 0, in: nom(x.p1), out: nom(x.p2) });
    else if (x.typ === "booking" && /red/i.test(String(x.styp || "")) && x.p1) (out.reds = out.reds || []).push({ min, x: 0, name: nom(x.p1) });
    else if (x.typ === "goal" && x.p1) {
      if (/own|propia/i.test(String(x.styp || "") + String(x.r || ""))) propia = true;
      if (x.h) h++; else a++;
      gm[x.h ? "home" : "away"].push({ m: min, x: 0, sc: h + " - " + a });
    }
  });
  // El marcador de cada gol solo si cuadra con el oficial y no hay goles en propia (no sabemos a qué lado los apunta Futmondo).
  if (!propia && h === Number(match.h && match.h.score) && a === Number(match.a && match.a.score) && h + a > 0) out.gm = gm;
  return out;
}

// Eventos de un partido TERMINADO en el formato de /fm-partido (antes FotMob): alineaciones [id, nombre, nota],
// goles (g), tarjetas (c) y cambios (s), con los minutos de Futmondo. Si no está terminado, null.
export function evDeFm(match, now) {
  if (!match || !match.h || !match.a) return null;
  if (!(estadoFm(match.st) === "final" && finCreible(match.info, now))) return null;
  const side = (T) => {
    const pl = (x) => [String(x.p._id), nom(x.p), Number(x.s.data && x.s.data.rating) > 0 ? Number(x.s.data.rating) : null];
    const ps = (T.ps || []).map(lin).filter(Boolean);
    return { st: ps.filter((x) => x.s.st === "st").sort((a, b) => Number(a.s.pos) - Number(b.s.pos)).map(pl), sb: ps.filter((x) => x.s.st === "bc" || x.s.st === "b").map(pl) };
  };
  const g = [], c = [], s = [];
  (match.tl || []).forEach((x) => {
    const m = Number(x.t) || 0;
    if (x.typ === "goal" && x.p1) g.push({ m, x: 0, p: String(x.p1._id), as: x.p2 ? String(x.p2._id) : "", og: /own|propia/i.test(String(x.styp || "") + String(x.r || "")) });
    else if (x.typ === "booking" && x.p1) c.push({ m, x: 0, p: String(x.p1._id), k: /red/i.test(String(x.styp || "")) ? "Red" : "Yellow" });
    else if (x.typ === "subs" && x.p1 && x.p2) s.push({ m, x: 0, o: String(x.p2._id), i: String(x.p1._id) });
  });
  return { id: match._id, home: side(match.h), away: side(match.a), g, c, s, src: "Futmondo" };
}
