import test from "node:test";
import assert from "node:assert/strict";
import { onceLado, detalleDeFm, cambiosDeFm, evDeFm } from "../functions/_lib/fm-partido.mjs";

// Ficha mínima con la forma de /2/match/fetchmatch de Futmondo
const jug = (id, name, role, st, pos, data) => ({ p: { _id: id, name, role }, s: { st, pos, data: data || {}, po: [{ mode: "as", p: 4 }, { mode: "marca", p: 4 }, { mode: "ss", p: 4 }] } });
const ROLES = ["portero", "defensa", "defensa", "defensa", "defensa", "centrocampista", "centrocampista", "centrocampista", "delantero", "delantero", "delantero"];
const lado = (pre, f) => ({ f, score: 1, ps: ROLES.map((r, i) => jug(pre + i, pre.toUpperCase() + i, r, "st", i + 1, { mins_played: 90, goals: i === 9 ? 1 : 0 })).concat([jug(pre + "s", "Sup" + pre, "delantero", "bc", 12, { mins_played: 20 }), jug(pre + "b", "Banq" + pre, "defensa", "b", 13, {})]) });
const partido = (st) => ({
  _id: "m1", st, info: { date: "2026-12-12T20:00:00.000Z" }, h: lado("h", "433"), a: lado("a", "433"),
  tl: [
    { typ: "goal", styp: "goal", p1: { _id: "h9", name: "H9" }, p2: { _id: "h8", name: "H8" }, h: true, t: 30 },
    { typ: "subs", p1: { _id: "hs", name: "Suph" }, p2: { _id: "h10", name: "H10" }, h: true, t: 70 },
    { typ: "booking", styp: "red", p1: { _id: "a3", name: "A3" }, h: false, t: 80 },
    { typ: "goal", styp: "goal", p1: { _id: "a9", name: "A9" }, h: false, t: 85 },
  ],
});
const ahora = Date.parse("2026-12-13T10:00:00Z");

test("once oficial: 11 titulares por hueco y formación; si falta uno, nada", () => {
  const o = onceLado(lado("h", "433"), { h0: "foto" });
  assert.equal(o.portero.length, 1); assert.equal(o.portero[0].photo, "foto");
  assert.equal(o.formation, "4-3-3"); assert.equal(o.forma, "4-3-3");
  assert.equal(onceLado(lado("h", "4231")).formation, "4-5-1");
  const roto = lado("h", "433"); roto.ps[3].s.st = "b";
  assert.equal(onceLado(roto), null);
  assert.equal(onceLado({ f: "433", ps: [] }), null); // antes del partido Futmondo no da jugadores
});

test("ficha del partido: marcador, goles y jugadores con iconos solo si ha empezado", () => {
  const d = detalleDeFm(partido("F"), "Local", "Visita", (po, data, role) => 7, ahora);
  assert.equal(d.state, "FINALIZADO"); assert.equal(d.score, 1); assert.equal(d.scoreAway, 1);
  assert.deepEqual(d.goalsHome, [{ text: "H9 30'" }]);
  assert.equal(d.homePlayers.length, 12); // 11 titulares + el que entró (no el que no jugó)
  assert.ok(d.homePlayers.find((p) => p.name === "Suph").hl.some((h) => /sign-in/.test(h.ico)));
  assert.equal(d.homePlayers[0].pts, 7);
  const pre = detalleDeFm(partido(""), "Local", "Visita", () => 7, ahora);
  assert.equal(pre.score, null); assert.equal(pre.homePlayers.length, 0);
});

test("cambios: cambio, roja y minuto de cada gol con el marcador", () => {
  const c = cambiosDeFm(partido("F"));
  assert.deepEqual(c.subs, [{ min: 70, x: 0, in: "Suph", out: "H10" }]);
  assert.deepEqual(c.reds, [{ min: 80, x: 0, name: "A3" }]);
  assert.equal(c.gm.away[0].sc, "1 - 1");
});

test("eventos de partido terminado (antes FotMob): ids de Futmondo; sin terminar, null", () => {
  const e = evDeFm(partido("F"), ahora);
  assert.equal(e.home.st.length, 11); assert.equal(e.g[0].as, "h8"); assert.equal(e.s[0].i, "hs");
  assert.equal(evDeFm(partido("Second Half"), ahora), null);
});
