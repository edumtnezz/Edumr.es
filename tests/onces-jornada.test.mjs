import test from "node:test";
import assert from "node:assert/strict";
import { publicarOnces } from "../cron/src/articulos.js";

// 09/12/2026: /jornada devolvió la J15 con la J16 ya avisada y los onces se publicaron y avisaron dos veces.
function entorno(st) {
  const kv = { "art:once:v1": st }, puts = [];
  return { puts, env: { TELEGRAM_BOT_TOKEN: "x", TELEGRAM_CHAT_ID: "1", PORRA: { get: async (k) => kv[k] || null, put: async (k, v) => { puts.push(k); kv[k] = JSON.parse(v); } } } };
}
const ahora = Date.UTC(2026, 11, 8, 0, 7); // minuto 7: toca

test("una jornada menor que la guardada no publica ni avisa", async () => {
  const { env, puts } = entorno({ jn: 16, ids: {}, fmt: 4, at: ahora });
  const llamadas = [];
  const f = async (u) => { llamadas.push(u); return { ok: true, json: async () => ({ matchday: 15 }) }; };
  const r = await publicarOnces(env, f, ahora);
  assert.equal(r.skipped, "jornada anterior a la guardada");
  assert.deepEqual(puts, []);
  assert.ok(!llamadas.some((u) => u.includes("telegram")));
});
