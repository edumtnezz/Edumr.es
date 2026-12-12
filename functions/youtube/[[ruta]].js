// edumr.es/youtube → Fábrica de Shorts (repo edumtnezz/fabrica-shorts), que corre en el VPS.
// Esta función solo reenvía: todo /youtube/... va a fabrica.edumr.es (túnel de Cloudflare "bot-miniapp",
// ruta fabrica.edumr.es → localhost:8077). El panel tiene su propia contraseña.
// Se puede cambiar el destino con la variable FABRICA_ORIGEN en Pages > Settings > Variables.
const ORIGEN = "https://fabrica.edumr.es";

export async function onRequest({ request, env }) {
  const entrada = new URL(request.url);
  const destino = new URL(entrada.pathname + entrada.search, (env && env.FABRICA_ORIGEN) || ORIGEN);
  const cabeceras = new Headers(request.headers);
  cabeceras.set("x-forwarded-host", entrada.host);
  try {
    const r = await fetch(destino, {
      method: request.method,
      headers: cabeceras,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual",
    });
    return new Response(r.body, r);
  } catch (e) {
    return new Response("La Fábrica de Shorts no responde ahora mismo.", {
      status: 502,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
}
