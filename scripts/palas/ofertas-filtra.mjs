// Deja de las ofertas de Padelful solo las de tiendas de España, de ESTA pala y con enlace directo (reglas en functions/_lib/palas.mjs).
// Uso: node scripts/palas/ofertas-filtra.mjs ofertas.jsonl salida.json
import fs from "node:fs"; import vm from "node:vm";
import { ofertasValidas } from "../../functions/_lib/palas.mjs";
const c = { window: {} }; vm.runInNewContext(fs.readFileSync(new URL("../../padel/datos.js", import.meta.url), "utf8"), c);
const BY = {}; c.window.PALAS.list.forEach((p) => { BY[p.i] = p; });
const out = {};
for (const l of fs.readFileSync(process.argv[2], "utf8").trim().split("\n")) {
  const d = JSON.parse(l);
  if (!d.of || !BY[d.id]) continue;
  const v = ofertasValidas(BY[d.id], d.of);
  if (v.length) out[d.id] = v;
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log(Object.keys(out).length, "palas con oferta válida en España");
