import test from "node:test";
import assert from "node:assert/strict";
import { CLUBES, parsearFrase, dudososConvocatoria } from "../functions/_lib/convocatorias.mjs";
const n = (k) => CLUBES.find((c) => c.key === k);
const nombres = Array.from({ length: 20 }, (_, i) => "Jugador" + String.fromCharCode(65 + i));
test("Celta: lista en frase con dorsales", () => {
  const html = "<p>La lista de convocados la formarán " + nombres.map((x, i) => x + " (" + (i + 1) + ")").join(", ") + " y Ultimo (39). Serán baja por lesión X (4).</p>";
  const r = parsearFrase(html, n("celta").frase); assert.equal(r.total, 21); assert.ok(!r.puestos[0].some((x) => /\d/.test(x)));
});
test("Barça: «la lista es la siguiente»", () => {
  const r = parsearFrase("<p>la lista es la siguiente: " + nombres.join(", ") + ".</p>", n("barcelona").frase); assert.equal(r.total, 20);
});
test("Sevilla: texto dentro de los datos de la página (\\u003c)", () => {
  const html = '<script>self.__next_f.push([1,"\\u003cp\\u003eLa convocatoria completa la conforman: ' + nombres.slice(0, 19).join(", ") + ' y Stassin.\\u003c/p\\u003e"])</script>';
  const r = parsearFrase(html, n("sevilla").frase); assert.equal(r.total, 20);
});
test("Rodrigo sin identificar protege a Rodri", () => {
  const d = dudososConvocatoria("Barcelona", new Set(), ["Rodrigo"], [{ id: 1, name: "Rodri", team: "Barcelona" }, { id: 2, name: "Pedri", team: "Barcelona" }]);
  assert.deepEqual(d, [1]);
});
