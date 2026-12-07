import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { partidosPasados, jornadaDeArchivo, mismoClubPorra } from "../functions/_lib/porra-historial.mjs";

const leer = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");
const f = (id, md, home, away, fecha, result) => ({ matchId: id, matchday: md, home, away, utcDate: fecha, status: result ? "FINISHED" : "TIMED", result: result || null });

// 07/12/2026: Madrid–Athletic (J15) acabó el domingo, pero el historial se quedaba en la J14 hasta el lunes 23:59.
test("partidosPasados: un partido terminado entra YA, sin esperar al lunes", () => {
  const lists = {
    rm: [
      f(1, 14, "Real Madrid CF", "Deportivo Alavés", "2026-11-28T20:00:00Z", { home: 1, away: 2 }),
      f(2, 15, "Athletic Club", "Real Madrid CF", "2026-12-06T15:15:00Z", { home: 1, away: 1 }),
      f(3, 16, "Real Madrid CF", "Girona FC", "2026-12-13T20:00:00Z", null),
    ],
    barca: [f(4, 15, "FC Barcelona", "RC Celta de Vigo", "2026-12-05T20:00:00Z", { home: 4, away: 1 })],
  };
  const ids = partidosPasados(lists).map((x) => x.matchId).sort();
  assert.deepEqual(ids, [1, 2, 4], "la J15 terminada está; la J16 sin jugar no");
});

test("partidosPasados: Madrid–Barça sale en las dos listas y cuenta una sola vez", () => {
  const clasico = f(9, 10, "FC Barcelona", "Real Madrid CF", "2026-10-25T20:00:00Z", { home: 1, away: 2 });
  assert.equal(partidosPasados({ rm: [clasico], barca: [clasico] }).length, 1);
  assert.deepEqual(partidosPasados(null), []);
});

test("jornadaDeArchivo: la guardada, la del id o, si es antiguo sin id, la del mismo día y clubes", () => {
  const lists = { rm: [f(7, 4, "Atlético de Madrid", "Real Madrid CF", "2026-09-20T16:30:00Z", { home: 2, away: 1 })], barca: [] };
  assert.equal(jornadaDeArchivo({ matchday: 12 }, lists), 12);
  assert.equal(jornadaDeArchivo({ matchId: 7 }, lists), 4);
  // El archivado antiguo no tenía matchday ni matchId, y el club salía como «Real Madrid» (sin CF)
  assert.equal(jornadaDeArchivo({ home: "Atlético de Madrid", away: "Real Madrid", utcDate: "2026-09-20T16:30:00Z" }, lists), 4);
  assert.equal(jornadaDeArchivo({ home: "Atlético de Madrid", away: "Real Madrid", utcDate: "2026-09-21T16:30:00Z" }, lists), null);
  assert.equal(mismoClubPorra("FC Barcelona", "Barça"), true);
  assert.equal(mismoClubPorra("Real Madrid CF", "Atlético de Madrid"), false);
});

// Guardas de estructura: que no vuelva a haber una lista de historial aparte que se quede atrasada.
test("la API manda al historial TODO partido terminado (no solo los de fuera de plazo)", () => {
  const api = leer("functions/api/laquiniela/[[path]].js");
  assert.match(api, /const past = partidosPasados\(lists\);/);
  assert.doesNotMatch(api, /const past = [^;]*porraShowUntil/);
});

test("La Porra: Historial y Clasificación son una sola pestaña, con la tira de jornadas común", () => {
  const html = leer("fantasy/porra/index.html");
  assert.doesNotMatch(html, /data-tab="historial"/);
  assert.doesNotMatch(html, /id="tab-historial"/);
  assert.match(html, /data-tab="participantes"/);
  // la tarjeta de jornada está FUERA de las pestañas: la misma jornada para La porra y Clasificación (como la Quiniela)
  assert.ok(html.indexOf('id="countdownPanel"') < html.indexOf('id="tab-porra"'));
  const js = leer("fantasy/porra/porra.js");
  assert.doesNotMatch(js, /renderHistory|porraHistory|histJ/);
  // Tira con TODAS las jornadas (de la primera a la última), no una ventana de tres ni solo las del historial
  assert.match(js, /for \(let n = lo; n <= hi; n\+\+\)/);
  // Una pestaña «historial» guardada al volver de la ficha de un club no puede dejar la pantalla en blanco
  assert.match(js, /if \(name === "historial"\) name = "participantes"/);
});

test("La Porra: sin dinero en la clasificación (pedido de Edu 07/12/2026)", () => {
  const js = leer("fantasy/porra/porra.js");
  const cl = js.slice(js.indexOf("Clasificación unificada"), js.indexOf("function switchTab"));
  assert.ok(cl.length > 500, "se ha encontrado el bloque de la clasificación");
  assert.doesNotMatch(cl, /€|premio|prima|1\.000\.000|500\.000/i);
});

// 07/12/2026 (pedido de Edu): en el móvil «Mi quiniela» quedaba a la izquierda y «Clasificación» a la derecha.
test("Quiniela y Porra: sus dos pestañas van juntas, mitad y mitad", () => {
  for (const p of ["fantasy/quiniela/index.html", "fantasy/porra/index.html"]) {
    assert.match(leer(p), /<nav class="tabs tabs-2" id="tabsNav">/, p);
  }
  const css = leer("fantasy/clasif.css");
  assert.match(css, /\.cx-sub \.tabs\.tabs-2 \.tab \{ flex: 1 1 0;/);
  assert.doesNotMatch(css.slice(css.indexOf(".tabs-2")), /space-between/);
});

// 07/12/2026 (pedido de Edu): «fallos» de Mi quiniela = solo los partidos en los que él puso pronóstico.
test("Quiniela: un partido sin pronóstico no cuenta como fallo", () => {
  const js = leer("fantasy/quiniela/quiniela.js");
  assert.doesNotMatch(js, /String\(played - me\.hits\)/);
  assert.match(js, /const jugados = state\.matches\.filter\(\(m\) => m\.result && picks\[m\.id\]\)/);
  // los aciertos tampoco se miden contra todos los partidos terminados («0 de 9»), sino contra los jugados
  assert.doesNotMatch(js, /`\$\{me\.hits\}\/\$\{played\}`/);
  assert.doesNotMatch(js, /`de \$\{played\}`/);
});

// 07/12/2026 (pedido de Edu): «nadie ha hecho pronóstico» no es «nadie ha acertado».
test("Porra y Quiniela: sin pronósticos se dice que nadie ha hecho pronóstico, no que nadie ha acertado", () => {
  const po = leer("fantasy/porra/porra.js");
  assert.match(po, /"Nadie ha hecho pronóstico"/);
  assert.match(po, /Nadie hizo pronóstico en este partido\./);
  // «nadie ha acertado» solo cuando alguien pronosticó (hayRes) y nadie acertó
  assert.match(po, /if \(!hayRes\) \{[^}]*Nadie ha hecho pronóstico/s);
  const qu = leer("fantasy/quiniela/quiniela.js");
  assert.match(qu, /if \(!totalJug\) \{[^]*?"Nadie ha hecho pronóstico"/);
  assert.match(qu, /else if \(topHits === 0\)/);
});
