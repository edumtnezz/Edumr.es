import test from "node:test";
import assert from "node:assert/strict";
import { zonaDeSlot, zonasJugador } from "../functions/_lib/analitica.mjs";

test("4-2-3-1: lateral derecho, centrales, pivotes, extremos y mediapunta", () => {
  const z = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((p) => zonaDeSlot(p, "4231"));
  assert.deepEqual(z, ["POR", "LD", "CEN", "CEN", "LI", "PIV", "PIV", "EXD", "MP", "EXI", "DEL"]);
});
test("4-3-3: los tres del medio son centrocampistas y el ataque no distingue", () => {
  const z = [6, 7, 8, 9, 10, 11].map((p) => zonaDeSlot(p, "433"));
  assert.deepEqual(z, ["PIV", "PIV", "PIV", "DEL", "DEL", "DEL"]);
});
test("3-4-3 y 3-5-2: carrileros como laterales", () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map((p) => zonaDeSlot(p, "343")), ["CEN", "CEN", "CEN", "LD", "PIV", "PIV", "LI"]);
  assert.equal(zonaDeSlot(5, "352"), "LD"); assert.equal(zonaDeSlot(9, "352"), "LI"); assert.equal(zonaDeSlot(10, "352"), "DEL");
});
test("4-4-2: bandas como extremos", () => {
  assert.deepEqual([6, 7, 8, 9, 10].map((p) => zonaDeSlot(p, "442")), ["EXD", "PIV", "PIV", "EXI", "DEL"]);
});
test("formación rara o hueco fuera de rango = null", () => {
  assert.equal(zonaDeSlot(3, "99"), null); assert.equal(zonaDeSlot(0, "433"), null); assert.equal(zonaDeSlot(12, "433"), null);
});
test("zonasJugador cuenta solo partidos anteriores a la jornada", () => {
  const fp = { 5: { a: "5|4231" }, 6: { a: "2|4231" }, 7: { a: "2|4231" } };
  assert.deepEqual(zonasJugador(fp, "a", 7), { LI: 1, LD: 1 });
  assert.deepEqual(zonasJugador(fp, "a", null), { LI: 1, LD: 2 });
});

import { relevoZona } from "../functions/_lib/analitica.mjs";
test("relevo por zona: el hueco del lateral va al otro lateral y no al pivote", () => {
  const filas = [
    { id: "ld", ro: "defensa", p: 0.9, fuera: true, nueva: true },
    { id: "li", ro: "defensa", p: 0.5, fuera: false },
    { id: "cen", ro: "defensa", p: 0.5, fuera: false },
    { id: "piv", ro: "medio", p: 0.5, fuera: false },
  ];
  const z = new Map([["ld", { LD: 5 }], ["li", { LI: 4, LD: 2 }], ["cen", { CEN: 6 }], ["piv", { PIV: 6 }]]);
  const o = relevoZona(filas, z, 0, 0.97);
  assert.equal(o[0], 0); assert.equal(o[1], 0.97); assert.equal(o[2], 0.5); assert.equal(o[3], 0.5); // lo que sobra del otro lateral no se reparte a otros de su línea ni al pivote
});
test("relevo por zona: sin experiencia en la zona reparte por línea", () => {
  const filas = [{ id: "a", ro: "defensa", p: 0.8, fuera: true, nueva: true }, { id: "b", ro: "defensa", p: 0.4, fuera: false }, { id: "c", ro: "medio", p: 0.4, fuera: false }];
  const o = relevoZona(filas, new Map(), 0, 0.97);
  assert.ok(o[1] > 0.4); assert.equal(o[2], 0.4);
});
