// Diario de LaLiga para «Últimos cambios» del Inicio: compara la clasificación y los goleadores de ahora con la última foto
// guardada y apunta lo que cambia (nuevo líder, tres primeros, descenso, goles de los máximos goleadores).
// Fuente: FotMob, a través de la web (/tabla y /lideres). Con un partido en juego no se compara: la tabla baila en directo.
import { publicarChollo, cholloSinArticulo } from "./articulos.js";
import { eventosTabla, limpiarTablaFalsa, eventosGoles, eventosRachas, cholloDe, cholloValido, medianasPos } from "../../functions/_lib/diario.mjs";

const K_FOTO = "diario:foto:v1", K_EV = "diario:v1";

export async function apuntarDiario(env, f = fetch, now = Date.now()) {
  if (!env || !env.PORRA) return { skipped: "sin kv" };
  if (new Date(now).getUTCMinutes() % 10 !== 4) return { skipped: "no toca" };
  const get = async (p) => { const r = await f("https://edumr.es/api/laquiniela/" + p, { headers: { "user-agent": "edumr-cron" } }); return r.ok ? r.json() : null; };
  const [jr, tb, ld] = await Promise.all([get("jornada"), get("tabla"), get("lideres")]);
  if (!jr || !Array.isArray(jr.matches)) return { error: "sin jornada" };
  if (jr.matches.some((m) => m.live && m.live.state === "live")) return { skipped: "partido en juego" };
  const tabla = tb && Array.isArray(tb.teams) && tb.teams.length >= 18 ? tb.teams.map((t) => ({ pos: t.pos, id: t.id, name: t.name })) : null;
  const goles = ld && Array.isArray(ld.goles) && ld.goles.length >= 5 ? ld.goles.map((p) => ({ id: p.id, n: p.n, team: p.team, tid: p.tid, v: p.v })) : null;
  const prev = (await env.PORRA.get(K_FOTO, "json")) || {};
  const nuevos = [];
  if (tabla && prev.tabla) nuevos.push(...eventosTabla(prev.tabla, tabla));
  // Solo se comparan fotos de la MISMA fuente (FotMob → football-data cambió los ids: saldrían goleadores «nuevos» falsos)
  const golesSrc = (ld && ld.src) || "";
  if (goles && prev.goles && prev.golesSrc === golesSrc) nuevos.push(...eventosGoles(prev.goles, goles));
  // Rachas de equipos: evento cuando un equipo juega y alarga la suya (la primera vez salen las que ya están vivas, con su fecha real)
  const rachas = ld && Array.isArray(ld.rachas) && ld.rachas.length >= 18 ? ld.rachas : null;
  if (rachas) nuevos.push(...eventosRachas(prev.rachas || null, rachas).filter((e) => now - e.at < 14 * 86400000));
  const fotoR = rachas ? Object.fromEntries(rachas.map((t) => [t.tid, { pj: t.pj }])) : (prev.rachas || null);
  // Chollo del día: uno al día, después de que Futmondo actualice los valores (si repite, sale marcado)
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(now));
  let chollo = prev.chollo || { dia: "", ids: [] };
  // Si el chollo de hoy ya no cumple el criterio (se cambió la regla o el jugador cayó en duda), se elige otro
  if (chollo.dia === hoy && chollo.ids && chollo.ids.length) {
    try { const mk0 = await get("mercado"); const dif0 = await get("dificultad"); const p0 = mk0 && Array.isArray(mk0.players) ? mk0.players.find((q) => String(q.id) === String(chollo.ids[0])) : null; if (p0 && !cholloValido(p0, medianasPos(mk0.players), dif0 && dif0.equipos && dif0.equipos.length ? dif0 : undefined)) { const mal = String(chollo.ids[0]); chollo = { dia: "", ids: chollo.ids.slice(1) }; const ev0 = (await env.PORRA.get(K_EV, "json")) || []; await env.PORRA.put(K_EV, JSON.stringify(ev0.filter((e) => !(e && e.cat === "chollo" && String(e.pid) === mal)))); } } catch (e) {}
  }
  if (chollo.dia !== hoy) {
    try {
      const log = (await env.PORRA.get("mkchg:v2", "json")) || [];
      const act = log.some((e) => e && e.n >= 50 && new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(e.at)) === hoy);
      if (act) {
        const [mk, dif] = await Promise.all([get("mercado"), get("dificultad")]);
        // Sin el calendario de dificultad no se puede confirmar que el calendario sea fácil: hoy no se elige chollo hasta tenerlo
        const c = mk && Array.isArray(mk.players) && mk.players.length >= 300 && dif && dif.equipos && dif.equipos.length ? cholloDe(mk.players, chollo.ids, dif) : null;
        if (c) { nuevos.push(c); chollo = { dia: hoy, ids: [c.pid].concat(chollo.ids || []).slice(0, 30) }; try { await publicarChollo(env, mk.players, c.pid, now, dif); } catch (e) {} }
      }
    } catch (e) {}
  }
  // Artículo del chollo de hoy: si ya había chollo elegido y aún no tiene artículo (o se cambió de jugador), se escribe ahora.
  if (chollo.dia === hoy && chollo.ids && chollo.ids.length) {
    try { if (await cholloSinArticulo(env, chollo.ids[0], now)) { const [mka, difa] = await Promise.all([get("mercado"), get("dificultad")]); if (mka && Array.isArray(mka.players) && mka.players.length >= 300 && difa && difa.equipos && difa.equipos.length) await publicarChollo(env, mka.players, chollo.ids[0], now, difa); } } catch (e) {}
  }
  // Si una fuente falla en esta pasada, se conserva su foto anterior (no se pierde la comparación).
  const foto = { at: now, tabla: tabla || prev.tabla || null, goles: goles || prev.goles || null, golesSrc: goles ? golesSrc : (prev.golesSrc || ""), rachas: fotoR, chollo };
  if (JSON.stringify([prev.tabla, prev.goles, prev.golesSrc, prev.rachas, prev.chollo]) !== JSON.stringify([foto.tabla, foto.goles, foto.golesSrc, foto.rachas, foto.chollo])) await env.PORRA.put(K_FOTO, JSON.stringify(foto));
  const evAntes = (await env.PORRA.get(K_EV, "json")) || [];
  const evLimpios = limpiarTablaFalsa(evAntes); // borra los «sale del descenso» falsos del 17/12/2026 (tabla sin id)
  if (nuevos.length || evLimpios.length !== evAntes.length) {
    const ev = evLimpios.filter((e) => e && now - e.at < 15 * 86400000);
    await env.PORRA.put(K_EV, JSON.stringify(ev.concat(nuevos.map((e) => Object.assign({}, e, { at: e.at || now }))).slice(-120)));
  }
  return { eventos: nuevos.length, primera: !prev.at };
}
