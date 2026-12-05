import test from "node:test";
import assert from "node:assert/strict";
import { lideresFD, rachasFD, nombreClub } from "../functions/_lib/diario.mjs";

const sc = (id, name, team, goals, penalties) => ({ player: { id, name }, team: { id: id * 10, shortName: team, crest: "https://crests.football-data.org/" + id + ".png" }, goals, penalties });

test("lideresFD: goles ordenados, penaltis solo los que tienen y amarillas solo apercibidos", () => {
  const out = lideresFD([sc(1, "A", "Barça", 8, 2), sc(2, "B", "Santander", 10, 0), sc(3, "C", "Betis", 7, 3), sc(4, "D", "Getafe", 6, 0), sc(5, "E", "Elche", 5, 1), sc(6, "F", "Osasuna", 4, 0)],
    [{ id: "x", n: "Baena", team: "Atlético de Madrid", logo: "l" }]);
  assert.deepEqual(out.goles.map((x) => x.n), ["B", "A", "C", "D", "E"]);
  assert.equal(out.goles[0].team, "Racing de Santander");
  assert.deepEqual(out.penaltis.map((x) => [x.n, x.v]), [["C", 3], ["A", 2], ["E", 1]]);
  assert.equal(out.amarillas.length, 1);
  assert.equal(out.amarillas[0].ap, 1);
  assert.deepEqual(out.tarjetas, []);
});

test("lideresFD: sin datos no inventa", () => {
  const out = lideresFD(null, null);
  assert.equal(out.goles.length, 0);
  assert.equal(out.amarillas.length, 0);
});

test("rachasFD: victorias y derrotas seguidas con partidos terminados", () => {
  const m = (d, h, a, gh, ga, st = "FINISHED") => ({ status: st, utcDate: "2026-11-" + d + "T20:00:00Z", homeTeam: { id: h, shortName: "T" + h }, awayTeam: { id: a, shortName: "T" + a }, score: { fullTime: { home: gh, away: ga } } });
  const r = rachasFD([m("01", 1, 2, 2, 0), m("08", 3, 1, 0, 1), m("15", 1, 4, 3, 1), m("22", 2, 1, 1, 1, "SCHEDULED")]);
  const t1 = r.find((x) => x.tid === "1"), t2 = r.find((x) => x.tid === "2");
  assert.equal(t1.w, 3);
  assert.equal(t2.l, 1);
  assert.equal(t1.pj, 3);
});

test("nombreClub: Santander → Racing de Santander", () => {
  assert.equal(nombreClub({ shortName: "Santander" }), "Racing de Santander");
  assert.equal(nombreClub({ name: "Real Madrid CF" }), "Real Madrid CF");
});
