// Puntos de Futmondo guardados por jornada, para que al abrir un partido terminado ya estén.
// Todo sale de Futmondo (nunca se inventa): aquí solo hay lógica pura de "qué partidos faltan"
// y "cuándo se da por completo un equipo".

// 22/11/2026: el calendario llama «Barça» al Barcelona y Futmondo «Barcelona». Con la clave de equipo («teamKey» quita la primera mayúscula) salían
// «arca» y «arcelona», no se emparejaban y el partido del Barça se guardaba SIN sus jugadores: aviso de Telegram sin puntos y con «arca – Villarreal».
// Esta clave los iguala. No cambiar la clave de los demás equipos: hay claves guardadas en KV con la forma antigua.
export function claveClub(k) {
  return k === "arca" || k === "barca" ? "arcelona" : k;
}

// Dos nombres de equipo son el mismo si sus claves (ya sin relleno) coinciden o una contiene a la otra.
export function sameTeam(a, b) {
  if (!a || !b) return false;
  return a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0;
}

// Partidos terminados que todavía no tienen sus puntos guardados.
// - matches: lista de football-data ({ status, utcDate, homeTeam, awayTeam }).
// - done: claves de equipo ya guardadas para esa jornada.
// - Un partido terminado cuenta pasados 105 min del inicio y hasta 40 h después.
// - football-data tarda a veces más de 3 h en cerrar un partido (Athletic–Espanyol, 20/11/2026: Futmondo ya
//   había publicado los puntos y aquí seguía "en juego"). Por eso un partido aún sin cerrar también se mira,
//   pasados 110 min y hasta 4 h: es solo una consulta de prueba a Futmondo, que decide si ya hay puntos.
export function pendingMatches(matches, done, keyOf, now) {
  const out = [];
  (Array.isArray(matches) ? matches : []).forEach((m) => {
    if (!m) return;
    const fin = m.status === "FINISHED" || m.status === "AWARDED";
    const abierto = m.status === "IN_PLAY" || m.status === "PAUSED" || m.status === "TIMED" || m.status === "SCHEDULED";
    if (!fin && !abierto) return;
    const t = Date.parse(m.utcDate) || 0;
    if (!t) return;
    if (fin ? (now < t + 105 * 60000 || now > t + 40 * 3600000) : (now < t + 110 * 60000 || now > t + 4 * 3600000)) return;
    const h = keyOf((m.homeTeam && (m.homeTeam.shortName || m.homeTeam.name)) || "");
    const a = keyOf((m.awayTeam && (m.awayTeam.shortName || m.awayTeam.name)) || "");
    if (!h || !a) return;
    const isDone = (k) => (done || []).some((d) => sameTeam(d, k));
    if (isDone(h) && isDone(a)) return;
    out.push({ home: h, away: a, t, fin, hn: (m.homeTeam && m.homeTeam.name) || "", an: (m.awayTeam && m.awayTeam.name) || "" });
  });
  return out;
}

// Jugadores del mercado que pertenecen a alguno de esos equipos.
export function rosterFor(players, teamKeys, keyOf) {
  return (Array.isArray(players) ? players : []).filter((p) => {
    if (!p || !p.id) return false;
    const pk = keyOf(p.team || "");
    return !!pk && teamKeys.some((k) => sameTeam(pk, k));
  });
}

// results: { id: { p, f } | null }. El partido se da por completo cuando casi toda la plantilla
// ya tiene su puntuación final (≥ 80 % y al menos 14 jugadores). Si no, se vuelve a mirar.
export function isComplete(results, rosterSize) {
  const ids = Object.keys(results || {});
  const fin = ids.filter((id) => results[id] && results[id].f === true && results[id].p != null).length;
  return fin >= 14 && rosterSize > 0 && fin / rosterSize >= 0.8;
}

// Equipos con sus puntos DEFINITIVOS. Los guardados como provisionales (`rec.prov`, ver abajo) no cuentan: se vuelven a mirar hasta que Futmondo cierre el partido.
export function doneTeams(rec) {
  const prov = (rec && rec.prov) || {};
  return ((rec && rec.teams) || []).filter((k) => !prov[k]);
}

// 06/12/2026 (Villarreal–Real Sociedad): Futmondo dejó el partido en «Second Half 83'» (2-1; acabó 3-1) y no lo marcó terminado nunca.
// Un partido así no sale en la lista de partidos del jugador (`/2/player/matches`), así que el aviso de puntos no saltaba, aunque la
// app de Futmondo SÍ enseña los puntos: salen de los datos de cada jugador DENTRO del partido (`/2/match/fetchmatch` → h.ps / a.ps).
// Se usan solo si football-data da el partido por terminado y han pasado 2 h 30 min del inicio; se guardan como PROVISIONALES
// (faltan los últimos minutos que Futmondo no recogió) y se sustituyen solos cuando Futmondo publique los suyos.
export const ESPERA_ATASCADO = 150 * 60000;
export function puedeProvisional(pm, now) {
  return !!(pm && pm.fin && pm.t && now >= pm.t + ESPERA_ATASCADO);
}

// partido: `answer.match` de fetchmatch. leaguePts(po, data, role): puntos de la liga (los mismos que el histórico: comprobado con partidos ya cerrados).
// Devuelve { idJugador: { p, f: true } | null }. Titular o suplente que entró = puntos calculados; banquillo sin jugar o no convocado = 0 (como `fitness`).
export function puntosAtascado(partido, leaguePts) {
  const res = {};
  [partido && partido.h, partido && partido.a].forEach((lado) => {
    ((lado && lado.ps) || []).forEach((x) => {
      const id = x && x.p && x.p._id;
      const s = (x && x.s) || {};
      if (!id) return;
      if (s.st === "st" || s.st === "bc") {
        const v = leaguePts(s.po, s.data, x.p.role);
        res[id] = v == null || !Number.isFinite(v) ? null : { p: v, f: true };
      } else if (s.st === "b" || s.st === "nc") res[id] = { p: 0, f: true };
    });
  });
  return res;
}

// 20/12/2026: el Barça–Real Sociedad (J17) se quedó sin puntos toda la noche y el Rayo–Málaga una hora después de que Futmondo los
// publicara. Causa: para saber si Futmondo ya había publicado se comparaba «partidos terminados del equipo» con el MÁXIMO de partidos
// JUGADOS por uno de sus jugadores; si nadie los ha jugado todos (Rayo con el J8 jugado el 9/12; Barça y Real Sociedad con el J23
// adelantado) nunca cuadraba y se esperaba para siempre.
// Ahora se mira de verdad: la ficha del partido en Futmondo (`fetchmatch`) dice quién jugó y su puntuación de cada medio; el array
// `fitness` del mercado (los puntos oficiales de los 5 últimos partidos del equipo) tiene en ALGUNA posición ese partido si ya está
// publicado. Se busca la posición donde casi toda la plantilla cuadra: los que no jugaron (b/nc) con 0 y los que jugaron con su
// puntuación (±1). Comprobado el 20/12: en la posición buena cuadran 26–29 de 26–29; en la de al lado, 8–15. Si no hay una sola
// posición clara, null (no publicado aún): nunca se adivina.
export const CUADRE_MIN = 0.9;
export function desfaseFitness(lado, fitOf, leaguePts) {
  const ps = (lado && lado.ps) || [];
  const ok = [];
  for (let o = 1; o <= 5; o++) {
    let n = 0, ag = 0;
    ps.forEach((x) => {
      const id = x && x.p && x.p._id, s = (x && x.s) || {};
      const fit = id ? fitOf(id) : null;
      if (!Array.isArray(fit) || fit.length < o) return;
      const fv = Number(fit[fit.length - o]);
      if (!Number.isFinite(fv)) return;
      if (s.st === "st" || s.st === "bc") {
        const v = leaguePts(s.po, s.data, x.p.role);
        if (v == null || !Number.isFinite(v)) return;
        n++; if (Math.abs(fv - v) <= 1) ag++;
      } else if (s.st === "b" || s.st === "nc") { n++; if (fv === 0) ag++; }
    });
    if (n >= 10 && ag / n >= CUADRE_MIN) ok.push(o);
  }
  return ok.length === 1 ? ok[0] : null;
}
