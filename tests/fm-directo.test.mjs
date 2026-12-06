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

import { subsDeFutmondo } from "../functions/_lib/sustituciones.mjs";
import { registroFutmondo, publico } from "../functions/_lib/formaciones.mjs";
test("cambios y formaciones de Futmondo", () => {
  const ps = (pre) => Array.from({ length: 11 }, (_, i) => ({ p: { _id: pre + i, name: pre + i }, s: { st: "st" } }));
  const m = { h: { t: { n: "Barcelona", _id: "b" }, ps: ps("b") }, a: { t: { n: "Celta de Vigo", _id: "c" }, ps: ps("c") }, tl: [{ typ: "subs", h: false, t: 46, p1: { _id: "x", name: "Swedberg" }, p2: { _id: "c4", name: "c4" } }] };
  const pt = subsDeFutmondo(m);
  assert.equal(pt.home.st.length, 11);
  assert.deepEqual(pt.subs[0], { h: 0, m: 46, i: ["x", "Swedberg"], o: ["c4", "c4"], l: 0 });
  const r = publico(registroFutmondo([{ matches: [{ _id: "1", st: "F", h: { name: "Barcelona", f: "433" }, a: { name: "Celta de Vigo", f: "343" } }, { _id: "2", st: null, h: { name: "Barcelona", f: "442" }, a: { name: "Elche", f: "442" } }] }]));
  assert.equal(r.partidos, 1);
  assert.deepEqual(r.equipos[0].f, { "4-3-3": 1 });
});

import { sumarTarjetas } from "../functions/_lib/sustituciones.mjs";
test("amarillas sumadas una vez por partido", () => {
  const m = { h: { ps: [{ p: { _id: "a", name: "Gavi" }, s: { data: { yellow_card: 1 } } }] }, a: { ps: [{ p: { _id: "b", name: "Aspas" }, s: { data: { red_card: 1 } } }] } };
  let r = sumarTarjetas(null, "1", m);
  r = sumarTarjetas(r, "1", m);
  r = sumarTarjetas(r, "2", m);
  assert.deepEqual(r.p.a, { n: "Gavi", y: 2, r: 0 });
  assert.equal(r.p.b.r, 2);
});
