import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../functions/api/laquiniela/[[path]].js", import.meta.url), "utf8");

// Edu (09/12/2026): la Quiniela mantiene la jornada terminada hasta las 08:00 del día siguiente al último
// partido (lunes de noche → martes 08:00) y entonces pasa sola a la siguiente.
test("la Quiniela abre con hold q (martes 08:00)", () => {
  assert.match(src, /getJornada\(env, matchday, matchday \? undefined : "q"\)/);
  assert.match(src, /hold === "q"\) return last \? madridDayEnd\(last\) \+ 8 \* 3600 \* 1000 \+ 1 : 0/);
  assert.match(src, /hold === "q" \? "currentq"/);
});

test("matemática: último partido lunes 21:00 Madrid → martes 08:00", () => {
  const kickoff = Date.parse("2026-12-14T21:00:00+01:00");
  const finDia = Date.parse("2026-12-14T23:59:59.999+01:00");
  const hasta = finDia + 8 * 3600 * 1000 + 1;
  assert.ok(hasta > kickoff);
  assert.equal(new Date(hasta).toISOString(), "2026-12-15T07:00:00.000Z"); // 08:00 en Madrid (invierno)
});
