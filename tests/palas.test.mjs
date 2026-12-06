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

// ---- 01/12/2026: historial de precios, ¿Lo compro? y título → pala
import { cuboDe, CUBOS, preciosTienda, sumaPunto, veredicto, emparejaTitulo } from "../functions/_lib/palas.mjs";
import { TIENDAS } from "../functions/_lib/palas-tiendas.mjs";
const cat = (() => { const c = { window: {} }; vm.runInNewContext(fs.readFileSync(new URL("../padel/datos.js", import.meta.url), "utf8"), c); return c.window.PALAS; })();

test("historial: cubo estable, precio más bajo disponible y un punto por día", () => {
  const c = cuboDe("nox-at10-genius-18k-alum-2025-agustin-tapia");
  assert.ok(c >= 0 && c < CUBOS && c === cuboDe("nox-at10-genius-18k-alum-2025-agustin-tapia"));
  const out = preciosTienda([{ handle: "x", variants: [{ price: "150.00", available: true }, { price: "120.00", available: false }, { price: "140.00", available: true }] }, { handle: "y", variants: [{ price: "99", available: true }] }], "pm", { "pm:x": "a" }, "Padel Market");
  assert.deepEqual(out, { a: [140, "Padel Market"] });
  let h = sumaPunto([], "2026-12-01", 150);
  h = sumaPunto(h, "2026-12-01", 140);
  h = sumaPunto(h, "2026-12-02", 130);
  assert.deepEqual(h, [["2026-12-01", 140], ["2026-12-02", 130]]);
});

test("mapa de tiendas: todas las palas existen en el catálogo", () => {
  const ids = new Set(cat.list.map((p) => p.i));
  const vals = Object.values(TIENDAS);
  assert.ok(vals.length > 100);
  for (const id of vals) assert.ok(ids.has(id), id);
});

test("¿Lo compro?: reglas", () => {
  assert.equal(veredicto({ precio: 200, nueva: 190 }).v, "no");
  assert.equal(veredicto({ precio: 100, nueva: 190, an: { n: 3, med: 130 } }).v, "si");
  assert.equal(veredicto({ precio: 135, nueva: 190, an: { n: 3, med: 130 } }).v, "espera");
  assert.equal(veredicto({ precio: 160, nueva: 190, an: { n: 3, med: 130 } }).v, "no");
  assert.equal(veredicto({ precio: 100, nueva: 190 }).v, "espera"); // sin anuncios no se juzga
  assert.equal(veredicto({ precio: 100, nueva: 200, rs: { n: 12, med: 0.6 } }).v, "si"); // 100 frente a 120
  assert.equal(veredicto({ precio: 100, nueva: null }), null);
});

test("título de anuncio → pala", () => {
  const c = emparejaTitulo("Pala Nox AT10 Genius 18K Alum 2025 Agustín Tapia", cat.list);
  assert.equal(c[0].p.i, "nox-at10-genius-18k-alum-2025-agustin-tapia");
  assert.equal(emparejaTitulo("zapatillas talla 42", cat.list).length, 0);
});

// ---- 01/12/2026 (noche): precios solo de tiendas de España, de esta pala y con enlace directo
import { ofertasValidas, esLaMisma, enlaceDirecto } from "../functions/_lib/palas.mjs";
test("ofertas: fuera otros países, otras palas y enlaces sin destino", () => {
  const mb = { n: "Adidas Metalbone 2026 - Ale Galan", y: 2026 };
  const of = [
    { store: "PadelProShop", country: "it", link: "https://pin.padelproshop.com/t/t?a=1&epi=Racchetta+da+Padel+Adidas+Metalbone+Superleggero+2026&url=https://padelproshop.com/it-it/products/racchetta-da-padel-adidas-metalbone-superleggero-2026", price: { value_eur: 84 } },
    { store: "PadelProShop", country: "es", link: "https://pin.padelproshop.com/t/t?a=1&epi=Pala+Adidas+Metalbone+Superlight+2026&url=https://padelproshop.com/products/pala-adidas-metalbone-superlight-2026", price: { value_eur: 88.9 } },
    { store: "Padelhaus", country: "ee", link: "https://padelhaus.ee/pood/adidas-metalbone-2026/?utm_source=pf", price: { value_eur: 249.95 } },
    { store: "PadelProShop", country: "es", link: "https://pin.padelproshop.com/t/t?a=1&epi=Pala+Adidas+Metalbone+2026+Ale+Galan&url=https://padelproshop.com/products/pala-adidas-metalbone-2026-ale-galan?utm_source=pf", price: { value_eur: 190 } },
    { store: "X", country: "es", link: "https://pin.x.com/t/t?a=1&epi=Pala+Adidas+Metalbone+2026", price: { value_eur: 150 } },
    { store: "Y", country: "es", out_of_stock_since: "2026-11-01", link: "https://y.es/products/pala-adidas-metalbone-2026", price: { value_eur: 120 } }
  ];
  assert.deepEqual(ofertasValidas(mb, of), [{ t: "PadelPROShop", p: 190, u: "https://padelproshop.com/products/pala-adidas-metalbone-2026-ale-galan" }]);
  assert.equal(esLaMisma({ n: "Siux Electra Elite 6 2026", y: 2026 }, "pala siux diablo elite 6 2027"), false);
  assert.equal(esLaMisma({ n: "Star Vie Kyra 2027", y: 2027 }, "Pala StarVie Kyra 2027"), true);
  assert.equal(enlaceDirecto("https://on.padelxpert.se/t/t?a=1"), null);
});

test("catálogo: cada tienda con enlace directo y el precio «desde» es el de una tienda", () => {
  for (const p of cat.list) {
    for (const t of p.ti || []) assert.ok(t.u && /^https:\/\//.test(t.u), p.i + " " + t.t);
    if (p.h != null) assert.ok((p.ti || []).some((t) => t.p === p.h), p.i);
  }
});

import { estadoTiendas } from "../functions/_lib/palas.mjs";
test("precio de hoy por tienda: más barato disponible, agotada = null y enlace directo", () => {
  const mapa = { "pm:x": "a", "pm:x2": "a", "pm:z": "b" };
  const out = estadoTiendas([
    { handle: "x", variants: [{ price: "150.00", available: true }, { price: "120.00", available: false }] },
    { handle: "x2", variants: [{ price: "140.00", available: true }] },
    { handle: "z", variants: [{ price: "99", available: false }] },
    { handle: "y", variants: [{ price: "99", available: true }] },
  ], "pm", mapa, "Padel Market", "padelmarket.com");
  assert.deepEqual(out, { a: { "Padel Market": [140, "https://padelmarket.com/products/x2"] }, b: { "Padel Market": [null, "https://padelmarket.com/products/z"] } });
});

test("urlSegunda: búsqueda limpia y bien codificada en Vinted y Wallapop", async () => {
  const { urlSegunda } = await import("../functions/_lib/palas.mjs");
  assert.equal(urlSegunda("vinted", "Nox AT10 Genius Ultra Light"), "https://www.vinted.es/catalog?search_text=Nox%20AT10%20Genius%20Ultra%20Light");
  assert.equal(urlSegunda("wallapop", "Nox  AT10+Genius"), "https://es.wallapop.com/search?keywords=Nox%20AT10%20Genius&order_by=price_low_to_high");
  assert.equal(urlSegunda("otro", "Nox"), null);
  assert.equal(urlSegunda("vinted", "  "), null);
});
