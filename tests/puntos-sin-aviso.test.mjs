// 20/12/2026: partidos con puntos guardados fuera de la pasada del cron también se avisan (una sola vez).
import test from "node:test";
import assert from "node:assert/strict";
import { puntosSinAviso } from "../cron/src/avisos.js";

const kv = (o) => ({ get: async (k) => (k in o ? o[k] : null), put: async () => {} });
const now = Date.parse("2026-12-20T17:40:00Z");
const fetchF = async (u) => ({ ok: true, json: async () => (/\/jornada\?/.test(u) ? { matchday: 17 } : /jornada=17/.test(u)
  ? { prov: [], items: [{ home: "Osasuna", away: "Villarreal", at: now - 20 * 3600000 }, { home: "Barça", away: "Real Sociedad", at: now - 60000 }, { home: "Rayo Vallecano", away: "Málaga", at: now - 60000 }] }
  : { prov: [], items: [] }) });

test("devuelve solo lo reciente que no está ni en la cola ni avisado", async () => {
  const env = { PORRA: kv({ "tg:puntos-cola:v1": [], "tg:puntos-enviados:v1": ["17|Rayo Vallecano|Málaga"] }) };
  const r = await puntosSinAviso(env, { fetch: fetchF, now });
  assert.deepEqual(r.map((x) => x.home), ["Barça"]);
});
test("«Barça» avisado como «Barcelona» no se repite", async () => {
  const env = { PORRA: kv({ "tg:puntos-cola:v1": [{ j: 17, home: "Barcelona", away: "Real Sociedad" }], "tg:puntos-enviados:v1": ["17|Rayo Vallecano|Málaga"] }) };
  assert.deepEqual(await puntosSinAviso(env, { fetch: fetchF, now }), []);
});
