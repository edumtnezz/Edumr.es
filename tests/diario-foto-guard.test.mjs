// 07/12/2026: «Ante Budimir llega a 10 goles» salía con una imagen rota. El `tid` de goleadores y rachas es de football-data (desde el 05/12) y el
// escudo de reserva se armaba con el URL de FotMob + ese id. Ahora el escudo sale del club por su nombre (mercado de Futmondo) y, si una foto no
// carga, la web cae al escudo o quita la imagen.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../functions/api/laquiniela/[[path]].js", import.meta.url), "utf8");
const ini = readFileSync(new URL("../fantasy/guiafantasy/inicio.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../fantasy/guiafantasy/inicio.css", import.meta.url), "utf8");

test("Últimos cambios: el escudo de las filas del diario no se arma con el id de otra fuente", () => {
  const i = api.indexOf("Diario de LaLiga (15/11/2026)");
  assert.ok(i > 0, "no se encuentra el bloque del diario");
  const bloque = api.slice(i, api.indexOf("items.sort((a, b) => b.at - a.at)", i));
  assert.ok(!/teamlogo\/["']\s*\+\s*tid/.test(bloque), "no armar URLs de escudo de FotMob con `tid` (ahora es de football-data)");
  assert.ok(/escudoClub\(e\.team\)/.test(bloque), "el escudo debe salir del club por su nombre (escudoClub)");
  assert.ok(/deGoleador\(e\)/.test(bloque), "el goleador debe buscarse con deGoleador (id, nombre exacto o emparejado estricto)");
});

test("Últimos cambios: una foto que no carga no se queda como imagen rota", () => {
  assert.ok(/addEventListener\("error"[\s\S]{0,400}#cam \.lg/.test(ini), "falta el oyente de error para las fotos de #cam");
  assert.ok(/data-f=/.test(ini), "falta el escudo de reserva (data-f) en las fotos de Últimos cambios");
  assert.ok(/pid = i\.pid \|\| i\.fid/.test(ini), "los goleadores traen fid: foto y ficha");
});

test("Cinta de noticias: en modo oscuro no es blanca", () => {
  const m = css.match(/html:not\(\[data-theme="light"\]\) :is\(#inicioTop,#tab-inicio\) \.tick\{([^}]*)\}/);
  assert.ok(m, "falta la regla de la cinta en modo oscuro");
  assert.ok(!/background:\s*#fff\b/i.test(m[1]), "la cinta no puede ser blanca en modo oscuro (Edu, 07/12/2026)");
});
