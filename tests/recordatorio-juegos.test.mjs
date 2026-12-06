import test from "node:test";
import assert from "node:assert/strict";
import { tocaJuegos, recordatorios } from "../cron/src/articulos.js";
import { juegos } from "../functions/_lib/articulos.mjs";

const H = 3600000;
const KO = Date.UTC(2026, 11, 11, 20); // vie 11/12 21:00 Madrid
const porra = (entries) => ({ matches: [{ matchId: "m1", matchday: 16, utcDate: "2026-12-12T20:00:00Z", home: "Real Madrid CF", away: "Deportivo Alavés", started: false, entries }] });

test("tocaJuegos: desde 30 h antes del primer partido, de 09 a 23 h, una vez por jornada", () => {
  assert.ok(tocaJuegos({ now: KO - 29 * H, hora: 15, ini: KO, jn: 16, hechos: {} }));
  assert.ok(!tocaJuegos({ now: KO - 31 * H, hora: 15, ini: KO, jn: 16, hechos: {} }));
  assert.ok(!tocaJuegos({ now: KO - 29 * H, hora: 7, ini: KO, jn: 16, hechos: {} }));
  assert.ok(!tocaJuegos({ now: KO + H, hora: 15, ini: KO, jn: 16, hechos: {} }));
  assert.ok(!tocaJuegos({ now: KO - 29 * H, hora: 15, ini: KO, jn: 16, hechos: { artjuegos16: 1 } }));
});

test("recordatorios: Quiniela a 26 h y a 3 h; Porra solo si nadie ha puesto resultado; sin repetir", () => {
  const PK = Date.UTC(2026, 11, 12, 20); // el partido de la Porra, un día después del primer partido
  const k = (o) => recordatorios(Object.assign({ ini: KO, jn: 16, porra: porra([]), enviados: {} }, o)).map((x) => x.key);
  assert.deepEqual(k({ now: KO - 20 * H }), ["q:16:26"]);                       // 20 h antes: Quiniela; la Porra aún está lejos
  assert.deepEqual(k({ now: PK - 20 * H, ini: KO }), ["p:m1:26"]);                // la Quiniela ya empezó; la Porra, a 20 h
  assert.deepEqual(k({ now: KO - 2 * H, porra: { matches: [] }, enviados: { "q:16:26": 1 } }), ["q:16:3"]); // segundo aviso a 3 h
  assert.deepEqual(k({ now: KO - 2 * H, porra: { matches: [] }, enviados: { "q:16:3": 1 } }), []);         // ya enviado
  assert.deepEqual(k({ now: PK - 2 * H, enviados: { "p:m1:3": 1 } }), []);
  assert.deepEqual(k({ now: PK - 20 * H, porra: porra([{ name: "Edu", home: 1, away: 0 }]) }), []); // alguien ya jugó la Porra
  assert.deepEqual(k({ now: PK + H }), []);                                        // partido empezado
  assert.deepEqual(k({ now: KO - 40 * H }), []);                                   // demasiado pronto
});

test("juegos: artículo con el primer partido y la Porra reales; sin partidos no hay artículo", () => {
  const jr = { matches: [{ day: "Vie", date: "11/12", time: "21:00", home: "Levante", away: "Racing" }, { day: "Sáb", date: "12/12", time: "21:00", home: "Real Madrid", away: "Alavés" }] };
  const a = juegos(jr, 16, porra([]));
  assert.equal(a.id, "artjuegos16");
  assert.match(a.body, /= EMPIEZA \| Vie 11\/12 21:00 \| az \| Levante – Racing/);
  assert.match(a.body, /## La Porra[\s\S]*Real Madrid – Alavés|## La Porra[\s\S]*Real Madrid – Deportivo Alavés/);
  assert.equal(juegos({ matches: [] }, 16, null), null);
});
