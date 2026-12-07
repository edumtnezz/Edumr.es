import test from "node:test";
import assert from "node:assert/strict";
import * as api from "../functions/api/laquiniela/[[path]].js";

// Clasificación «General (todas)» de La Quiniela (/api/laquiniela/global).
// 07/12/2026: tardaba hasta 8 s porque leía las 38 jornadas una detrás de otra. Ahora se leen a la vez.

const NOW = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const partido = (id, status, h, a, ms) => ({
  id, utcDate: iso(ms), status,
  homeTeam: { id: id * 2, shortName: "L" + id, tla: "L" + id },
  awayTeam: { id: id * 2 + 1, shortName: "V" + id, tla: "V" + id },
  score: { fullTime: { home: h, away: a } },
});
const jornadaKv = (n, matches, final) => JSON.stringify({ fetchedAt: NOW, final: !!final, data: { source: "football-data", matchday: n, matches } });

function mkEnv(delay) {
  const kv = new Map();
  const wait = () => (delay ? new Promise((r) => setTimeout(r, delay)) : null);
  // J1: dos partidos terminados. J2: uno terminado. J23 (adelantada): uno terminado y pronósticos ya hechos.
  kv.set("jornada:current", jornadaKv(2, [partido(21, "FINISHED", 1, 0, NOW - 86400000), partido(22, "TIMED", null, null, NOW + 86400000)]));
  kv.set("jornada:1", jornadaKv(1, [partido(11, "FINISHED", 2, 0, NOW - 9 * 86400000), partido(12, "FINISHED", 1, 1, NOW - 9 * 86400000)], true));
  kv.set("jornada:2", jornadaKv(2, [partido(21, "FINISHED", 1, 0, NOW - 86400000), partido(22, "TIMED", null, null, NOW + 86400000)]));
  kv.set("jornada:23", jornadaKv(23, [partido(231, "FINISHED", 0, 3, NOW - 3 * 86400000)], true));
  kv.set("all:1", JSON.stringify({ edu: { name: "Edu", picks: { 11: "1", 12: "X" } }, jasmin: { name: "Jasmin", picks: { 11: "2", 12: "X" } } }));
  kv.set("all:2", JSON.stringify({ edu: { name: "Edu", picks: { 21: "1", 22: "1" } }, jasmin: { name: "Jasmin", picks: { 21: "2" } } }));
  kv.set("all:23", JSON.stringify({ jasmin: { name: "Jasmin", picks: { 231: "2" } } }));
  return { PORRA: {
    async get(k, t) { await wait(); const v = kv.get(k); return v == null ? null : (t === "json" || (t && t.type === "json") ? JSON.parse(v) : v); },
    async put(k, v) { await wait(); kv.set(k, v); },
    async delete(k) { kv.delete(k); },
    async list({ prefix }) { await wait(); return { keys: [...kv.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }; },
  }, _kv: kv };
}
const get = (env) => api.onRequestGet({ request: new Request("https://edumr.es/api/laquiniela/global"), env, params: { path: ["global"] }, waitUntil() {} });

test("suma los aciertos de cada jornada, con las adelantadas, y ordena por total", async () => {
  const g = await (await get(mkEnv())).json();
  assert.deepEqual(g.jornadas, [1, 2, 23]);
  assert.equal(g.current, 2);
  // Edu: J1 2 aciertos (1 y X), J2 1 acierto (el otro partido no ha terminado). Jasmin: J1 1 (X), J2 0, J23 1.
  const edu = g.standings.find((s) => s.key === "edu");
  const jas = g.standings.find((s) => s.key === "jasmin");
  assert.equal(edu.total, 3);
  assert.deepEqual(edu.byJornada, { 1: 2, 2: 1 });
  assert.equal(jas.total, 2);
  assert.deepEqual(jas.byJornada, { 1: 1, 2: 0, 23: 1 });
  assert.deepEqual(g.standings.map((s) => s.rank), [1, 2]);
  assert.equal(g.standings[0].key, "edu");
  assert.equal(g.vivo, undefined);
});

test("con un partido en juego avisa con vivo:true (la respuesta no se sirve de copia vieja)", async () => {
  const env = mkEnv();
  env._kv.set("jornada:current", jornadaKv(2, [partido(21, "IN_PLAY", 1, 0, NOW - 3600000), partido(22, "TIMED", null, null, NOW + 86400000)]));
  env._kv.set("jornada:2", jornadaKv(2, [partido(21, "IN_PLAY", 1, 0, NOW - 3600000), partido(22, "TIMED", null, null, NOW + 86400000)]));
  const g = await (await get(env)).json();
  assert.equal(g.vivo, true);
});

test("lee las 38 jornadas a la vez: no tarda la suma de todas las lecturas", async () => {
  const env = mkEnv(15); // 15 ms por lectura de KV
  const t0 = Date.now();
  const g = await (await get(env)).json();
  const ms = Date.now() - t0;
  assert.equal(g.standings.length, 2);
  // Una detrás de otra serían más de 38 × 2 lecturas × 15 ms = 1,1 s solo en pronósticos.
  assert.ok(ms < 700, "tardó " + ms + " ms");
});

test("la ruta global usa la copia buena (caché de borde, KV y servir al momento)", async () => {
  const src = (await import("node:fs")).readFileSync(new URL("../functions/api/laquiniela/[[path]].js", import.meta.url), "utf8");
  assert.match(src, /const EDGE_TTL = \{ global: \d+/);
  assert.match(src, /const SWR_OK = new Set\(\["global"/);
  assert.match(src, /const SNAP_MAX = \{ global: \d+/);
  assert.match(src, /path !== "global" \|\| txt0\.indexOf\('"vivo":true'\) < 0/);
  assert.match(src, /path !== "global" \|\| sn\.txt\.indexOf\('"vivo":true'\) < 0/);
});
