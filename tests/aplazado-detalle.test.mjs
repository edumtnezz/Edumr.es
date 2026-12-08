// Un partido aplazado (Rayo–Athletic, J8 jugado en la J16) se pide a su jornada ORIGINAL
// y, mientras no se ha jugado, el «FINALIZADO 0-0» de relleno de Comuniate no se enseña.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../fantasy/guiafantasy/mercado.js", import.meta.url), "utf8");

test("detallepartido usa la jornada original del aplazado", () => {
  assert.match(src, /const jDet = Number\(m\.aplazado\) > 0 \? Number\(m\.aplazado\) : jn;/);
  assert.match(src, /"\/detallepartido\?home=" \+ enc\(m\.home\) \+ "&away=" \+ enc\(m\.away\) \+ "&jornada=" \+ enc\(jDet\)/);
});

test("el relleno 0-0 de un aplazado sin jugar se descarta", () => {
  assert.match(src, /Number\(m\.aplazado\) > 0\) \{ const ko0 = kickoffMs\(m\); if \(ko0 && Date\.now\(\) < ko0 \+ 100 \* 60000\)/);
});
