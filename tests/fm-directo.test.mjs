import test from "node:test";
import assert from "node:assert/strict";
import { estadoFm, liveDeFm, directoDeFm, formacion } from "../functions/_lib/fm-directo.mjs";

const m = (st, hs, as, min) => ({ st, h: { name: "Villarreal", score: hs }, a: { name: "Real Sociedad", score: as }, info: { min } });

test("estados de Futmondo", () => {
  assert.equal(estadoFm("F"), "final");
  assert.equal(estadoFm("Second Half"), "live");
  assert.equal(estadoFm("HT"), "descanso");
  assert.equal(estadoFm(null), null);
});

test("un partido en juego parado (ficha sin actualizar) no se da por bueno", () => {
  assert.equal(liveDeFm(m("Second Half", 2, 1, 83), false), null);
  assert.deepEqual(liveDeFm(m("Second Half", 2, 1, 83), true), { state: "live", label: "EN JUEGO", minute: "83'", score: "2 - 1" });
  assert.deepEqual(liveDeFm(m("F", 3, 1, 90), false), { state: "final", label: "FINALIZADO", minute: "", score: "3 - 1" });
});

test("ficha: formación, cambios y marcador de cada gol", () => {
  const p = (id, name, pos, st, data) => ({ p: { _id: id, name }, s: { st, pos, data: data || {} } });
  const h = { f: "433", score: 1, t: { n: "Barcelona" }, ps: [p("g", "Portero", 1, "st")].concat([2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => p("j" + i, "J" + i, i, "st", i === 11 ? { goals: 1 } : {}))).concat([p("s1", "Supl", 0, "bc"), p("n1", "Fuera", 0, "nc")]) };
  const a = { f: "343", score: 0, t: { n: "Celta" }, ps: [] };
  const tl = [{ typ: "goal", h: true, t: 42, p1: { _id: "j11", name: "J11" } }, { typ: "subs", h: true, t: 60, p1: { _id: "s1", name: "Supl" }, p2: { _id: "j10", name: "J10" } }];
  const o = directoDeFm({ st: "F", h, a, tl, info: { min: 90 } }, null, { s1: "/f.png" }, false);
  assert.equal(o.finished, true);
  assert.deepEqual(o.score, [1, 0]);
  assert.equal(o.lineup.h.f, "4-3-3");
  assert.equal(o.lineup.h.st[0].y, 0);
  assert.equal(o.lineup.h.st.find((q) => q.fid === "j10").so, 60);
  assert.equal(o.lineup.h.sb.length, 1);
  assert.equal(o.lineup.h.sb[0].si, 60);
  assert.equal(o.lineup.h.sb[0].img, "/f.png");
  assert.equal(o.events[0].sc, "1 - 0");
  assert.equal(formacion("4231"), "4-2-3-1");
});

test("ficha parada en juego: no se enseña", () => {
  assert.equal(directoDeFm({ st: "Second Half", h: { score: 2, ps: [] }, a: { score: 1, ps: [] }, tl: [], info: { min: 83 } }, null, {}, false), null);
});
