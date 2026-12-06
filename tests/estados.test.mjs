import test from "node:test";
import assert from "node:assert/strict";
import { emparejar, fotoEstados, cambios } from "../functions/_lib/estados.mjs";

const teams = { 1: { name: "Atlético" }, 2: { name: "Athletic" } };
const fm = [
  { id: "a", name: "Julián Álvarez", team: "Atlético de Madrid", role: "delantero" },
  { id: "b", name: "Iñaki Williams", team: "Athletic de Bilbao", role: "delantero" },
  { id: "c", name: "Nico Williams", team: "Athletic de Bilbao", role: "delantero" },
  { id: "d", name: "J. Cardoso", team: "Atlético de Madrid", role: "centrocampista" },
];

test("empareja por equipo y nombre, con acentos y alias", () => {
  const m = emparejar([{ id: 1, name: "Julián Alvarez", teamID: 1, position: 4 }, { id: 2, name: "Johnny", teamID: 1, position: 3 }], teams, fm);
  assert.equal(m.get(1).id, "a"); assert.equal(m.get(2).id, "d");
});

test("si hay dos candidatos no empareja", () => {
  const m = emparejar([{ id: 3, name: "Williams", teamID: 2, position: 4 }], teams, fm);
  assert.equal(m.has(3), false);
});

test("no cruza equipos", () => {
  const m = emparejar([{ id: 4, name: "Julián Álvarez", teamID: 2, position: 4 }], teams, fm);
  assert.equal(m.has(4), false);
});

test("cambios: primera pasada nada; después solo lo que cambia", () => {
  const bw = (st, info) => ({ data: { teams, players: { 1: { id: 1, name: "Julián Álvarez", teamID: 1, position: 4, status: st, statusInfo: info, statusChange: 100 } } } });
  const f1 = fotoEstados(bw("ok"), fm), f2 = fotoEstados(bw("doubt", "Molestias."), fm);
  assert.deepEqual(cambios(null, f1, 1), []);
  assert.deepEqual(cambios(f1, f1, 1), []);
  const c = cambios(f1, f2, 5);
  assert.equal(c.length, 1); assert.equal(c[0].id, "a"); assert.equal(c[0].de, "ok"); assert.equal(c[0].a, "duda"); assert.equal(c[0].fuenteAt, 100000);
});

import { noticiaPlantilla, hechosNoticia, cuerpoNoticia, resumenValido, recambio, ajustarOnce, partirInfo, clubKey } from "../functions/_lib/estados.mjs";
import { candidatos, proximo, idNoticia } from "../cron/src/partes.js";

const P = { id: "p1", name: "Aitor Fernández", team: "Osasuna", role: "portero", points: 40, matches: 11, avg: 3.6, value: 1300000 };
const H = () => hechosNoticia({ p: P, de: "duda", a: "lesionado", info: "Lesión muscular en el gemelo. Retorno estimado: Mediados de Diciembre.", mp: { n: 12, c: 11, s: 0, rd: 0 }, rec: { name: "Sergio Herrera" }, prox: { jornada: 13, rival: "Málaga", casa: true } });

test("partirInfo separa parte y retorno", () => {
  assert.deepEqual(partirInfo("Lesión en el menisco. Retorno estimado: Vuelta indefinida."), { parte: "Lesión en el menisco", retorno: "sin fecha" });
  assert.deepEqual(partirInfo("Molestias en la rodilla."), { parte: "Molestias en la rodilla", retorno: "" });
});

test("la plantilla solo coloca los hechos y no repite el motivo", () => {
  const n = noticiaPlantilla(H()), body = cuerpoNoticia(n);
  assert.match(n.title, /^Aitor Fernández, baja: lesión muscular en el gemelo$/);
  assert.equal(n.lead, "El portero del Osasuna estará fuera hasta mediados de Diciembre y se pierde la jornada 13 ante el Málaga.");
  assert.doesNotMatch(body, /gemelo/); assert.doesNotMatch(body, /Biwenger/); assert.doesNotMatch(body, /jornada 13/);
  assert.match(body, /## Cómo afecta\n- Es titular habitual: 11 de 12/); assert.match(body, /Recambio más probable: Sergio Herrera/); assert.match(body, /## Consejo fantasy\nNo lo alinees\./);
});

test("el resumen de la IA se rechaza si trae un número o un nombre que no está en los hechos", () => {
  const h = H();
  assert.equal(resumenValido("El portero del Osasuna se pierde la jornada 13 ante el Málaga y su vuelta se estima para mediados de Diciembre.", h), true);
  assert.equal(resumenValido("Aitor Fernández es baja en el Osasuna para la jornada 13 ante el Málaga y estará fuera 5 semanas, según ha podido saber esta redacción.", h), false);
  assert.equal(resumenValido("Aitor Fernández es baja en el Osasuna para la jornada 13 ante el Málaga y el técnico Lisci tendrá que buscar otro portero para ese partido.", h), false);
});

test("recambio: solo si el que cae es titular habitual; el suplente del puesto con más minutos", () => {
  const all = [P, { id: "p2", name: "Sergio Herrera", team: "Osasuna", role: "portero" }, { id: "p3", name: "Otro", team: "Osasuna", role: "portero" }, { id: "p4", name: "Defensa", team: "Osasuna", role: "defensa" }];
  const min = { p1: { n: 12, c: 11, s: 0, rd: 0, t: 990 }, p2: { n: 12, c: 1, s: 0, rd: 0, t: 90 }, p3: { n: 12, c: 0, s: 0, rd: 0, t: 0 }, p4: { n: 12, c: 2, s: 0, rd: 0, t: 300 } };
  assert.equal(recambio(P, all, min, {}).id, "p2");
  assert.equal(recambio(P, all, { ...min, p1: { n: 12, c: 3, s: 0, rd: 0, t: 270 } }, {}), null);
  assert.equal(recambio(P, all, min, { p2: { e: "lesionado" } }), null);
  const side = { name: "Osasuna", starters: [{ name: "Aitor", full: "Aitor Fernández", pos: "Portero", prob: 90, x: 50, y: 87 }] };
  const r = ajustarOnce(side, all, min, { p1: { e: "lesionado", info: "x" } });
  assert.equal(r[0].entra, "Sergio Herrera"); assert.equal(side.starters[0].full, "Sergio Herrera"); assert.equal(side.starters[0].prob, null); assert.equal(side.starters[0].x, 50);
});

test("clubKey iguala los nombres del calendario y de Futmondo", () => {
  for (const [a, b] of [["Barça", "Barcelona"], ["Atleti", "Atlético de Madrid"], ["Sevilla FC", "Sevilla"], ["Real Betis", "Betis"], ["Racing de Santander", "Racing"], ["Athletic", "Athletic de Bilbao"], ["Deportivo", "Deportivo de la Coruña"]]) assert.equal(clubKey(a), clubKey(b));
  assert.notEqual(clubKey("Real Madrid"), clubKey("Real Sociedad")); assert.notEqual(clubKey("Athletic"), clubKey("Atlético"));
  assert.deepEqual(proximo({ matchday: 13, matches: [{ home: "Barça", away: "Villarreal" }] }, "Barcelona"), { jornada: 13, rival: "Villarreal", casa: true });
});

test("candidatos: estados recientes y altas; sin duplicar jugador", () => {
  const now = 10 * 86400000;
  const foto = { bw: { a: { e: "duda", info: "x", at: now - 86400000 }, b: { e: "lesionado", info: "y", at: now - 9 * 86400000 }, c: { e: "apercibido", info: "", at: now - 1000 } } };
  const ev = [{ src: "bw", id: "d", de: "lesionado", a: "ok", at: now - 3600000 }, { src: "fm", id: "z", de: "ok", a: "duda", at: now - 5000 }, { src: "bw", id: "a", de: "duda", a: "lesionado", info: "roto", at: now - 4000, fuenteAt: now - 6000 }];
  const c = candidatos(foto, ev, now);
  assert.deepEqual(c.map((x) => x.id + ":" + x.a).sort(), ["a:lesionado", "d:ok"]);
  assert.match(idNoticia(c[0]), /^[a-z0-9]{2,16}$/);
});

test("emparejar: nombres distintos entre Biwenger y Futmondo (Sørloth, Johaneko/Louis-Jean, Sadick/Mujaid)", async () => {
  const { emparejar } = await import("../functions/_lib/estados.mjs");
  const teams = { 1: { name: "Atlético" }, 2: { name: "Athletic" }, 3: { name: "Rayo Vallecano" }, 4: { name: "Racing" } };
  const bw = [{ id: 1, name: "Sørloth", teamID: 1, position: 4 }, { id: 2, name: "Johaneko", teamID: 2, position: 2 }, { id: 3, name: "Sadick", teamID: 3, position: 2 }, { id: 4, name: "Sainz-Maza", teamID: 4, position: 3 }];
  const fm = [{ id: "a", name: "Sorloth", team: "Atlético de Madrid", role: "delantero" }, { id: "b", name: "Louis-Jean", team: "Athletic de Bilbao", role: "defensa" }, { id: "c", name: "Mujaid", team: "Rayo Vallecano", role: "defensa" }, { id: "d", name: "Iñigo Sainz", team: "Racing", role: "centrocampista" }];
  const m = emparejar(bw, teams, fm);
  assert.deepEqual([1, 2, 3, 4].map((i) => (m.get(i) || {}).id), ["a", "b", "c", "d"]);
});

test("22/11: si su equipo ya jugó, el próximo partido es de la jornada siguiente (no «jornada 13» ya jugada)", () => {
  const fin = { live: { state: "final" } };
  assert.deepEqual(proximo({ matchday: 13, matches: [{ home: "Barça", away: "Villarreal", ...fin }] }, "Villarreal"), { jornada: 14, rival: "", casa: null });
  assert.deepEqual(proximo({ matchday: 13, matches: [{ home: "Barça", away: "Villarreal", ...fin }, { home: "Getafe", away: "Atleti" }] }, "Getafe"), { jornada: 13, rival: "Atleti", casa: true });
});

test("22/11: un ALTA que dura menos de 45 min (Biwenger quita y pone la sanción) no se publica", () => {
  const now = 10 * 86400000, min = 60000;
  const san = { src: "bw", id: "f", de: "ok", a: "sancionado", info: "Roja directa.", at: now - 90 * min };
  const reciente = candidatos({ bw: {} }, [san, { src: "bw", id: "f", de: "sancionado", a: "ok", info: "", at: now - 24 * min }], now);
  assert.deepEqual(reciente.map((x) => x.id + ":" + x.a), ["f:sancionado"]);
  const sanVieja = { ...san, at: now - 30 * 60 * min };
  const estable = candidatos({ bw: {} }, [sanVieja, { src: "bw", id: "f", de: "sancionado", a: "ok", info: "", at: now - 50 * min }], now);
  assert.deepEqual(estable.map((x) => x.id + ":" + x.a), ["f:ok"]);
  // y si vuelve a salir sancionado, el estado actual es sancionado
  const otra = candidatos({ bw: {} }, [san, { src: "bw", id: "f", de: "sancionado", a: "ok", info: "", at: now - 60 * min }, { src: "bw", id: "f", de: "ok", a: "sancionado", info: "Roja directa.", at: now - 30 * min }], now);
  assert.deepEqual(otra.map((x) => x.id + ":" + x.a), ["f:sancionado"]);
});

test("06/12: un «ok» a menos de 24 h de ponerle la sanción no es alta (Zubeldia: sanción 22:00, ok 00:24)", () => {
  const now = 10 * 86400000, h = 3600000;
  const san = { src: "bw", id: "z", de: "ok", a: "sancionado", info: "Acumulación de tarjetas amarillas.", at: now - 14 * h };
  const ok = { src: "bw", id: "z", de: "sancionado", a: "ok", info: "", at: now - 11.5 * h };
  assert.deepEqual(candidatos({ bw: {} }, [san, ok], now).map((x) => x.id + ":" + x.a), ["z:sancionado"]);
});
