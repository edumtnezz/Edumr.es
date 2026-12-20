// 20/12/2026: puntos publicados por Futmondo detectados con la ficha del partido frente al `fitness` del mercado.
import test from "node:test";
import assert from "node:assert/strict";
import { desfaseFitness, pendingMatches } from "../functions/_lib/matchpoints.mjs";

const pts = (po) => (po && po.v != null ? po.v : null); // puntuación de prueba: la que trae el jugador
const lado = (filas) => ({ ps: filas.map(([id, st, v]) => ({ p: { _id: id, role: "defensa" }, s: { st, po: { v }, data: {} } })) });

// 12 jugaron (puntos 1..12) y 4 no (0). fitness: [ant2, ant1, ESTE]
const L = lado([...Array.from({ length: 12 }, (_, i) => ["j" + i, "st", i + 1]), ["b1", "b", 0], ["b2", "nc", 0], ["b3", "nc", 0], ["b4", "b", 0]]);
const fit = (o) => (id) => {
  const este = id[0] === "j" ? Number(id.slice(1)) + 1 : 0;
  const prev = id[0] === "j" ? (Number(id.slice(1)) * 7) % 5 + 3 : 4; // partido anterior: otros valores
  return o === 1 ? [9, prev, este] : o === 2 ? [prev, este, 6] : [9, 9, prev];
};

test("publicado: el partido está en la última posición", () => assert.equal(desfaseFitness(L, fit(1), pts), 1));
test("publicado y luego jugó otro: penúltima posición", () => assert.equal(desfaseFitness(L, fit(2), pts), 2));
test("sin publicar: null (nunca el partido anterior)", () => assert.equal(desfaseFitness(L, fit(0), pts), null));
test("±1 vale (bonificación que no se ve en la ficha)", () => {
  const f = (id) => { const a = fit(1)(id).slice(); if (id === "j3") a[2] += 1; return a; };
  assert.equal(desfaseFitness(L, f, pts), 1);
});
test("pocos jugadores con dato: null", () => assert.equal(desfaseFitness(lado([["j0", "st", 1]]), () => [1], pts), null));
test("pendingMatches lleva los nombres del partido", () => {
  const t = Date.parse("2026-12-20T13:00:00Z");
  const r = pendingMatches([{ status: "FINISHED", utcDate: "2026-12-20T13:00:00Z", homeTeam: { name: "Rayo Vallecano de Madrid", shortName: "Rayo Vallecano" }, awayTeam: { name: "Málaga CF", shortName: "Málaga" } }], [], (x) => x.toLowerCase(), t + 3 * 3600000);
  assert.equal(r[0].hn, "Rayo Vallecano de Madrid");
});
