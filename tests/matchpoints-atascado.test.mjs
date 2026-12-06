import test from "node:test";
import assert from "node:assert/strict";
import { pendingMatches, doneTeams, puedeProvisional, puntosAtascado, ESPERA_ATASCADO } from "../functions/_lib/matchpoints.mjs";
import { textoPuntos } from "../cron/src/avisos.js";
import { puntosPartido } from "../functions/_lib/articulos.mjs";

// Villarreal–Real Sociedad (05/12/2026): Futmondo lo dejó en «Second Half 83'» y no sacábamos los puntos.
test("doneTeams: los provisionales no cuentan como hechos", () => {
  assert.deepEqual(doneTeams({ teams: ["a", "b", "c"], prov: { b: 1, c: 1 } }), ["a"]);
  assert.deepEqual(doneTeams({ teams: ["a"] }), ["a"]);
  assert.deepEqual(doneTeams(null), []);
});

test("pendingMatches dice si football-data lo da por terminado", () => {
  const t = Date.parse("2026-12-05T17:30:00Z");
  const m = (status) => [{ status, utcDate: new Date(t).toISOString(), homeTeam: { name: "Villarreal" }, awayTeam: { name: "Real Sociedad" } }];
  const k = (x) => String(x).toLowerCase();
  assert.equal(pendingMatches(m("FINISHED"), [], k, t + 4 * 3600000)[0].fin, true);
  assert.equal(pendingMatches(m("IN_PLAY"), [], k, t + 2 * 3600000)[0].fin, false);
});

test("puedeProvisional: solo terminado y con 2 h 30 min del inicio", () => {
  const t = 1e12;
  assert.equal(puedeProvisional({ fin: true, t }, t + ESPERA_ATASCADO - 1), false);
  assert.equal(puedeProvisional({ fin: true, t }, t + ESPERA_ATASCADO), true);
  assert.equal(puedeProvisional({ fin: false, t }, t + 5 * ESPERA_ATASCADO), false);
});

test("puntosAtascado: jugó = puntos de liga, banquillo/no convocado = 0, sin datos = null", () => {
  const x = (id, st, extra) => ({ p: { _id: id, role: "delantero" }, s: Object.assign({ st, po: [], data: {} }, extra || {}) });
  const partido = { h: { ps: [x("a", "st"), x("b", "bc"), x("c", "b"), x("d", "nc")] }, a: { ps: [x("e", "st"), x("f", "xx")] } };
  const r = puntosAtascado(partido, (po, d, role) => (d && d.nada ? null : 7));
  assert.deepEqual(r.a, { p: 7, f: true });
  assert.deepEqual(r.b, { p: 7, f: true });
  assert.deepEqual(r.c, { p: 0, f: true });
  assert.deepEqual(r.d, { p: 0, f: true });
  assert.equal(r.f, undefined);
  const sin = puntosAtascado({ h: { ps: [x("z", "st", { data: { nada: 1 } })] }, a: { ps: [] } }, (po, d) => (d.nada ? null : 1));
  assert.equal(sin.z, null);
});

test("el aviso y el artículo dicen que son provisionales", () => {
  const t = textoPuntos({ j: 15, home: "Villarreal", away: "Real Sociedad", marcador: "3 - 1", prov: 1 });
  assert.match(t, /PROVISIONALES/);
  assert.match(t, /no ha cerrado/);
  assert.doesNotMatch(textoPuntos({ j: 15, home: "Villarreal", away: "Real Sociedad" }), /PROVISIONALES/);
  const ps = [];
  for (let i = 0; i < 14; i++) { ps.push({ id: "h" + i, name: "H" + i, team: "Villarreal", value: 1e6 }); ps.push({ id: "a" + i, name: "A" + i, team: "Real Sociedad", value: 1e6 }); }
  const pts = {}; ps.forEach((p, i) => { pts[p.id] = (i % 7) + 1; });
  const a = puntosPartido(ps, pts, { j: 15, home: "Villarreal", away: "Real Sociedad", prov: 1 }, "3 - 1");
  assert.match(a.lead, /PROVISIONALES/);
  assert.match(a.body, /PROVISIONAL/);
  const b = puntosPartido(ps, pts, { j: 15, home: "Villarreal", away: "Real Sociedad" }, "3 - 1");
  assert.doesNotMatch(b.lead, /PROVISIONAL/);
  assert.doesNotMatch(b.body, /PROVISIONAL/);
});

import { rehacerPuntos } from "../cron/src/articulos.js";
const envConKV = (own) => { const kv = { "own:news:v2": own }; return { kv, PORRA: { get: async (k) => kv[k], put: async (k, v) => { kv[k] = JSON.parse(v); } } }; };
const resp = (o) => async () => ({ ok: true, json: async () => o });
const art = (extra) => Object.assign({ id: "artpuntos15villarreal", art: "artpuntos", f: 2, mr: 1, title: "Puntos del Villarreal – Real Sociedad (J15)", body: "= MARCADOR | 3 - 1 | az | x", publishedAt: Date.now() - 600000 }, extra);

test("rehacerPuntos: si el artículo ya dice lo que toca, solo se marca como comprobado", async () => {
  const e = envConKV([art({ pv: 1 })]);
  const n = await rehacerPuntos(e, resp({ items: [{ home: "Villarreal", away: "Real Sociedad", prov: 1 }] }), Date.now());
  assert.equal(n, 0);
  assert.equal(e.kv["own:news:v2"][0].pvc, 1);
});
test("rehacerPuntos: partido no provisional y artículo normal sin marcar: se marca y no se rehace", async () => {
  const e = envConKV([art({})]);
  assert.equal(await rehacerPuntos(e, resp({ items: [{ home: "Villarreal", away: "Real Sociedad" }] }), Date.now()), 0);
  assert.equal(e.kv["own:news:v2"][0].pvc, 1);
});
test("rehacerPuntos: sin respuesta de la API no toca nada", async () => {
  const e = envConKV([art({})]);
  assert.equal(await rehacerPuntos(e, async () => ({ ok: false }), Date.now()), 0);
  assert.equal(e.kv["own:news:v2"][0].pvc, undefined);
});
