import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../functions/api/laquiniela/[[path]].js", import.meta.url), "utf8");

// 14/12/2026 (pedido de Edu): la Quiniela enseñaba partidos como «no finalizados» cuando ya habían acabado, porque solo
// miraba football-data. Ahora toma también el «FINALIZADO» de /jornada (Comuniate + Futmondo + football-data).
test("la Quiniela cierra los partidos que /jornada ya da por terminados", () => {
  assert.match(src, /async function cerrarTerminados\(env, jornada\)/);
  assert.match(src, /const jornada = await cerrarTerminados\(env, await getJornada\(env, matchday, matchday \? undefined : "q"\)\)/);
  assert.match(src, /getJornada\(env, j\)\.then\(\(jd\) => cerrarTerminados\(env, jd\)\)/);
});

test("nunca se da por terminado un partido antes de FIN_MIN_MS desde el saque", () => {
  const f = src.slice(src.indexOf("async function cerrarTerminados"), src.indexOf("async function buildState"));
  assert.match(f, /now - ko >= FIN_MIN_MS/);
  assert.match(f, /x\.live\.state !== "final"/);
  assert.match(f, /status: "FINISHED"/);
});
