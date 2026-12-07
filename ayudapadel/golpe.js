// Ficha de un golpe. Dos formas de verlo:
//  · 3D: personaje que repite el movimiento real (postura detectada en el vídeo).
//  · Vídeo real: el trozo del vídeo de YouTube de cada paso, en bucle.
// Los pasos (título y frase) salen de lo que explica el jugador en el vídeo.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const seg = location.pathname.split("/").filter(Boolean);
const id = seg[1] && seg[1] !== "golpe" ? seg[1] : new URLSearchParams(location.search).get("g") || "bandeja";
const G = window.AYUDA_GOLPES || [];
const g = G.find((x) => x.id === id) || G[0];
const P = g.pasos;
let cur = 0, modo = g.mov ? "3d" : "vid", player = null, playing = true, slow = false, v3d = null;
const m = /^#p(\d+)$/.exec(location.hash);
if (m) cur = Math.min(P.length - 1, Math.max(0, Number(m[1]) - 1));

document.title = g.nombre + " · Ayuda Pádel";
$("nombre").textContent = g.nombre;
if ($("mgolpe")) { $("mgolpe").textContent = g.nombre; $("mgolpe").href = "/ayudapadel/" + g.id + "/"; }
$("tipo").textContent = g.tipo;
$("bars").innerHTML = P.map(() => "<i><b></b></i>").join("");
const bars = [...document.querySelectorAll("#bars b")];
$("pasos").innerHTML = P.map((p, k) => '<li><button type="button" class="' + (p.ok ? "ok" : "ko") + '" data-k="' + k + '"><i>' + (p.ok ? "✓" : "✕") + "</i>" + esc(p.t) + "</button></li>").join("");
$("src").innerHTML = (g.mov ? "Movimiento del 3D sacado del vídeo, fotograma a fotograma" + (g.mov.espejo ? " (en espejo: en el vídeo es zurdo)" : "") + ". " : "") + 'Vídeo: <a href="' + esc(g.video.url) + '" target="_blank" rel="noopener">' + esc(g.video.titulo) + "</a> (" + esc(g.video.canal) + ")";
if (!g.mov) $("m3d").parentElement.hidden = true;

function cargando(txt) { const c = $("cargando"); if (!c) return; if (txt) c.textContent = txt; else c.remove(); }

// ---------- pasos ----------
function pinta() {
  const p = P[cur];
  $("num").textContent = "PASO " + (cur + 1) + " DE " + P.length;
  $("txt").textContent = p.t;
  $("dsc").textContent = p.d;
  $("badge").className = "badge " + (p.ok ? "ok" : "ko");
  $("badge").innerHTML = "<span>" + (p.ok ? "✓" : "✕") + "</span>" + (p.ok ? "Así" : "Evítalo");
  document.querySelectorAll("#pasos button").forEach((b, k) => b.setAttribute("aria-current", k === cur ? "true" : "false"));
  if (history.replaceState) history.replaceState(null, "", "#p" + (cur + 1));
}
function ir(k) {
  cur = (k + P.length) % P.length;
  pinta();
  const p = P[cur];
  if (modo === "3d" && !p.f) ponModo("vid");
  if (modo === "3d" && v3d) { v3d.ir(p.f[0], p.f[1]); setPlay(true, true); }
  if (modo === "vid" && player && player.seekTo) { player.seekTo(p.s, true); setPlay(true); }
}
function setPlay(v, soloIcono) {
  playing = v;
  $("pz").classList.toggle("on", !v);
  if (soloIcono) return;
  if (modo === "3d" && v3d) v3d.jugar(v);
  if (modo === "vid" && player && player.playVideo) v ? player.playVideo() : player.pauseVideo();
}
function ponModo(md) {
  modo = md;
  $("stage").classList.toggle("m3d", md === "3d");
  $("m3d").setAttribute("aria-selected", md === "3d" ? "true" : "false");
  $("mvid").setAttribute("aria-selected", md === "vid" ? "true" : "false");
  $("hint").textContent = md === "3d" ? "Arrastra para girar · Toca para pausar" : "Desliza para cambiar · Toca para pausar";
  $("hint").classList.remove("off");
  setTimeout(() => $("hint").classList.add("off"), 3500);
  if (md === "vid") { arrancaVideo(); if (player && player.seekTo) { player.seekTo(P[cur].s, true); player.playVideo(); } }
  else if (player && player.pauseVideo) player.pauseVideo();
  if (md === "3d") arranca3d();
}
$("m3d").addEventListener("click", () => ponModo("3d"));
$("mvid").addEventListener("click", () => ponModo("vid"));
$("pasos").addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (b) ir(Number(b.dataset.k)); });
addEventListener("keydown", (e) => { if (e.key === "ArrowRight") ir(cur + 1); else if (e.key === "ArrowLeft") ir(cur - 1); });
$("spd").addEventListener("click", () => {
  slow = !slow;
  $("spd").textContent = slow ? "1×" : "0,5×";
  if (v3d) v3d.velocidad(slow ? 0.17 : 0.35);
  if (player && player.setPlaybackRate) player.setPlaybackRate(slow ? 0.5 : 1);
});
setTimeout(() => $("hint").classList.add("off"), 4000);

// Gestos: en vídeo, deslizar cambia de paso; en los dos, tocar pausa.
let sx = 0, sy = 0, st = 0;
for (const el of [$("touch"), $("v3d")]) {
  el.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
  el.addEventListener("pointerup", (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    $("hint").classList.add("off");
    if (el.id === "touch" && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) ir(cur + (dx < 0 ? 1 : -1));
    else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && performance.now() - st < 450) setPlay(!playing);
  });
}

// Barra de progreso y bucle del tramo
setInterval(() => {
  const p = P[cur];
  let f = 0;
  if (modo === "3d" && v3d && p.f) {
    f = (v3d.t - p.f[0]) / (p.f[1] - p.f[0]);
    if (!v3d.juega && playing) setPlay(false, true);
  } else if (modo === "vid" && player && player.getCurrentTime) {
    const now = player.getCurrentTime();
    if (now >= p.e || now < p.s - 1) player.seekTo(p.s, true);
    f = (now - p.s) / (p.e - p.s);
  }
  bars.forEach((b, k) => { b.style.width = (k < cur ? 100 : k === cur ? Math.max(0, Math.min(100, f * 100)) : 0) + "%"; });
}, 120);

// ---------- 3D ----------
let cargando3d = false;
async function arranca3d() {
  if (v3d || cargando3d || !g.mov) return;
  cargando3d = true;
  cargando("Cargando el 3D…");
  try {
    const [{ crear }, mod, mov] = await Promise.all([
      import("/ayudapadel/golpe3d.js"),
      import("/ayudapadel/personaje.js"),
      fetch(g.mov.url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
    ]);
    mov.impacto = g.mov.impacto; mov.bola = g.mov.bola;
    const bin = Uint8Array.from(atob(mod.default), (c) => c.charCodeAt(0)).buffer;
    v3d = await crear($("v3d"), { modelo: bin, mov });
    cargando();
    const p = P[cur];
    if (p.f) v3d.ir(p.f[0], p.f[1]);
  } catch (e) {
    cargando3d = false;
    ponModo("vid");
  }
}

// ---------- vídeo de YouTube ----------
let apiPedida = false;
function arrancaVideo() {
  if (apiPedida) return;
  apiPedida = true;
  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player("yt", {
      host: "https://www.youtube-nocookie.com",
      videoId: g.video.id,
      playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, start: P[cur].s, disablekb: 1, iv_load_policy: 3, cc_load_policy: 0 },
      events: {
        onReady: (e) => { e.target.mute(); e.target.seekTo(P[cur].s, true); if (modo === "vid") e.target.playVideo(); else e.target.pauseVideo(); if (modo === "vid") cargando(); },
        onError: () => { if (modo === "vid") cargando("No se pudo cargar el vídeo. Ábrelo en YouTube con el enlace de abajo."); },
      },
    });
  };
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(s);
}

pinta();
if (!P[cur].f) modo = "vid";
ponModo(modo);
