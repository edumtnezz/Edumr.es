import test from "node:test";
import assert from "node:assert/strict";
import { hoyJuegan, loMejorDelDia, clubK, partidosDelDia } from "../functions/_lib/articulos.mjs";
import { tocaDiario, ddDe } from "../cron/src/articulos.js";

const mk = (i, team, o = {}) => ({ id: "p" + i, name: "Jugador " + i, team, role: "delantero", value: 6e6, matches: 10, avg: 6, prob: 90, ...o });
const jr = (ms) => ({ matchday: 15, matches: ms });
const m = (date, time, home, away, st = "") => ({ day: "Sáb", date, time, home, away, live: st ? { state: st } : undefined });

test("clubK empareja nombres de Futmondo y football-data", () => {
  assert.equal(clubK("Athletic de Bilbao"), clubK("Athletic Club"));
  assert.equal(clubK("Atlético de Madrid"), clubK("Atlético Madrid"));
  assert.equal(clubK("Racing"), clubK("Racing de Santander"));
  assert.equal(clubK("Deportivo Alavés"), clubK("Alavés"));
  assert.notEqual(clubK("Deportivo Alavés"), clubK("Deportivo A Coruña"));
  assert.notEqual(clubK("Espanyol"), clubK("Barcelona"));
});

test("hoyJuegan: solo equipos que juegan hoy y nada si ya terminaron", () => {
  const ps = [mk(1, "Real Betis", { avg: 8 }), mk(2, "Real Betis", { est: "lesionado", avg: 7 }), mk(3, "Valencia", { avg: 9 }), mk(4, "Sevilla", { avg: 9 }), mk(5, "Atlético de Madrid", { est: "apercibido", avg: 6 })];
  const j = jr([m("6/12", "21:00", "Atleti", "Betis"), m("7/12", "21:00", "Sevilla", "Málaga")]);
  const a = hoyJuegan(ps, j, "6/12");
  assert.ok(a);
  assert.match(a.id, /^arthoy\d{4}$/);
  assert.match(a.title, /^Hoy sábado 6\/12: 1 partido/);
  assert.ok(a.body.includes("@ p1 |"), "el mejor del Betis sale");
  assert.ok(a.body.includes("@ p2 |"), "el lesionado del Betis sale como baja");
  assert.ok(a.body.includes("@ p5 |"), "el apercibido del Atleti sale");
  assert.ok(!a.body.includes("@ p3 |") && !a.body.includes("@ p4 |"), "equipos que no juegan hoy no salen");
  assert.equal(hoyJuegan(ps, jr([m("6/12", "21:00", "Atleti", "Betis", "final")]), "6/12"), null);
  assert.equal(hoyJuegan(ps, j, "9/12"), null);
});

test("loMejorDelDia: espera a los puntos de todos los equipos y no mezcla otros días", () => {
  const ps = []; let k = 0;
  for (const t of ["Real Betis", "Atlético de Madrid", "Sevilla"]) for (let i = 0; i < 12; i++) ps.push(mk(++k, t, { value: i === 0 ? 20e6 : 3e6 }));
  const pts = {}; ps.filter((p) => p.team !== "Sevilla").forEach((p, i) => { pts[p.id] = (i % 9) + 1; });
  const j = jr([m("6/12", "21:00", "Atleti", "Betis", "final"), m("7/12", "21:00", "Sevilla", "Málaga")]);
  const a = loMejorDelDia(ps, pts, j, "6/12");
  assert.ok(a && /^artdiares\d{4}$/.test(a.id));
  assert.ok(!Object.keys(pts).length || a.body.includes("## Los mejores del día"));
  // un equipo del día sin puntos publicados → undefined (reintentar), nunca datos viejos
  const j2 = jr([m("6/12", "21:00", "Sevilla", "Betis", "final")]);
  assert.equal(loMejorDelDia(ps, pts, j2, "6/12"), undefined);
  // partido sin terminar → null
  assert.equal(loMejorDelDia(ps, pts, jr([m("6/12", "21:00", "Atleti", "Betis")]), "6/12"), null);
});

test("tocaDiario: hoy juegan a las 10, lo mejor del día 4 h después del último partido, una vez", () => {
  const dd = "6/12", d = (h) => Date.UTC(2026, 11, 6, h - 1, 0); // hora de Madrid ≈ UTC+1 en diciembre
  const j = jr([m(dd, "21:00", "Atleti", "Betis")]);
  assert.equal(ddDe(d(12)), dd);
  assert.equal(tocaDiario({ now: d(9), hora: 9, jr: j, hechos: {} }), null, "antes de las 10 no sale «Hoy juegan»");
  assert.deepEqual(tocaDiario({ now: d(10), hora: 10, jr: j, hechos: {} }), { t: "arthoy", dd });
  assert.equal(tocaDiario({ now: d(10), hora: 10, jr: j, hechos: { ["arthoy" + dd]: 1 } }), null);
  const fin = jr([m(dd, "21:00", "Atleti", "Betis", "final")]);
  assert.equal(tocaDiario({ now: d(22), hora: 22, jr: fin, hechos: {} }), null, "acaba de terminar: aún no");
  const manana = Date.UTC(2026, 11, 7, 9 - 1, 30);
  assert.deepEqual(tocaDiario({ now: manana, hora: 9, jr: fin, hechos: {} }), { t: "artdiares", dd });
  assert.equal(tocaDiario({ now: manana, hora: 9, jr: fin, hechos: { ["artdiares" + dd]: 1 } }), null);
  assert.equal(tocaDiario({ now: Date.UTC(2026, 11, 6, 23, 30), hora: 0, jr: j, hechos: {} }), null, "de noche no");
});
