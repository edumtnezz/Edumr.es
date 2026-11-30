// edumr.es/palas: lectura de la IA limpia, precio de Padelful y catálogo sin datos inventados.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { limpiaLectura, parsePrecioPadelful, ID_VALIDO } from "../functions/_lib/palas.mjs";

test("limpiaLectura: solo campos conocidos y con su tipo", () => {
  const l = limpiaLectura({ marca: " Nox ", modelo: "AT10 Genius 18K", anio: "temporada 2025", precio: "85,50 €", estado: "Muy bueno", alertas: ["", "Ninguna", "El logo pone NOKS"], confianza: "altísima", extra: "x" });
  assert.deepEqual(l, { marca: "Nox", modelo: "AT10 Genius 18K", anio: "2025", precio: 85.5, estado: "Muy bueno", alertas: ["El logo pone NOKS"], confianza: "baja" });
  assert.equal(limpiaLectura(null), null);
  assert.equal(limpiaLectura({ precio: 99999 }).precio, null);
});

test("parsePrecioPadelful: PVP, precio de hoy, tienda y fecha", () => {
  const html = '<div data-racket-field="price-summary" class="x"><p>Precio de venta recomendado</p> <s>€340</s> <b>€183</b><span> en PadelProShop</span><p>Actualizado el 29 Nov</p><a href="#buy">';
  assert.deepEqual(parsePrecioPadelful(html), { pvp: 340, hoy: 183, tienda: "PadelProShop", fecha: "29 Nov" });
  assert.deepEqual(parsePrecioPadelful('<div data-racket-field="price-summary">Aún no hay precio en tiendas<a '), { pvp: null, hoy: null, tienda: null, fecha: null });
  assert.equal(parsePrecioPadelful("<html></html>"), null);
});

test("catálogo: cada pala con id válido, nombre y fuente; sin campos vacíos inventados", () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(new URL("../padel/datos.js", import.meta.url), "utf8"), ctx);
  const d = ctx.window.PALAS;
  assert.ok(d && d.list.length > 100, "catálogo cargado");
  const ids = new Set();
  for (const p of d.list) {
    assert.ok(ID_VALIDO.test(p.i), "id " + p.i);
    assert.ok(!ids.has(p.i), "id repetido " + p.i); ids.add(p.i);
    assert.ok(p.n && p.m, "nombre y marca " + p.i);
    if (p.r) assert.equal(p.r.length, 5);
    if (p.h != null) assert.ok(p.h > 0 && p.h < 2000, "precio hoy " + p.i);
    if (p.ve) assert.ok(p.vs, "ventas sin fuente " + p.i);
    if (p.bn) assert.ok(p.bs, "balance sin fuente " + p.i);
    if (p.ga) assert.ok(p.gp, "gama sin motivo " + p.i);
    for (const t of p.ti || []) assert.ok(t.t && (t.p == null || (t.p > 0 && t.p < 2000)), "tienda " + p.i);
    if (p.j) assert.ok(p.js, "jugador sin fuente " + p.i);
  }
});

test("listas: 10 palas cada una, con fuente, y las del catálogo existen", () => {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(new URL("../padel/datos.js", import.meta.url), "utf8"), ctx);
  const d = ctx.window.PALAS, ids = new Set(d.list.map((p) => p.i));
  for (const id of ["mejores-2026", "mas-vendidas", "control", "ataque", "menos-100", "calidad-precio"]) {
    const l = d.listas.find((x) => x.id === id);
    assert.ok(l, "falta la lista " + id);
    assert.equal(l.items.length, 10, id);
    assert.ok(l.src.length && l.src.every((s) => /^https:/.test(s.u)), "fuente " + id);
    for (const it of l.items) assert.ok(it.i ? ids.has(it.i) : it.n, id + " " + JSON.stringify(it));
  }
});
