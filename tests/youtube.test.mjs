import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/youtube/[[ruta]].js";

test("edumr.es/youtube reenvía a la Fábrica con la misma ruta y sin seguir redirecciones", async () => {
  const visto = [];
  globalThis.fetch = async (url, init) => {
    visto.push([String(url), init.method, init.redirect]);
    return new Response("ok", { status: 303, headers: { location: "/youtube/entrar" } });
  };
  const r = await onRequest({ request: new Request("https://edumr.es/youtube/gasto?dias=7"), env: {} });
  assert.equal(visto[0][0], "https://fabrica.edumr.es/youtube/gasto?dias=7");
  assert.equal(visto[0][2], "manual");
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), "/youtube/entrar");
});

test("si la Fábrica no responde, 502 con texto claro", async () => {
  globalThis.fetch = async () => { throw new Error("caído"); };
  const r = await onRequest({ request: new Request("https://edumr.es/youtube/"), env: {} });
  assert.equal(r.status, 502);
});
