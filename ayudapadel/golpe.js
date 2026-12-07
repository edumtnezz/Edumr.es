// Ficha de un golpe, solo en 3D: el personaje repite el movimiento real del vídeo.
// Se reproduce solo, en bucle; se puede pausar, deslizar la barra y girar el personaje.
// Los pasos (título y frase) salen de lo que explica el jugador en el vídeo; el vídeo queda abajo como fuente.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const seg = location.pathname.split("/").filter(Boolean);
const id = seg[1] && seg[1] !== "golpe" ? seg[1] : new URLSearchParams(location.search).get("g") || "bandeja";
const G = window.AYUDA_GOLPES || [];
const g = G.find((x) => x.id === id) || G[0];
const P = g.pasos;
const con3d = !!g.mov;
let cur = 0, playing = true, slow = false, v3d = null, arrastra = false;
const m = /^#p(\d+)$/.exec(location.hash);
if (m) cur = Math.min(P.length - 1, Math.max(0, Number(m[1]) - 1));

document.title = g.nombre + " · Ayuda Pádel";
$("nombre").textContent = g.nombre;
if ($("mgolpe")) { $("mgolpe").textContent = g.nombre; $("mgolpe").href = "/ayudapadel/" + g.id + "/"; }
$("tipo").textContent = g.tipo;

// Pasos con movimiento (f) y consejos sin movimiento (errores)
const T = P.map((p, k) => ({ p, k })).filter((x) => con3d && x.p.f);
const E = P.map((p, k) => ({ p, k })).filter((x) => !(con3d && x.p.f));
$("pasos").innerHTML = P.map((p, k) => {
  const anim = con3d && p.f;
  return '<li><' + (anim ? "button type=\"button\" data-k=\"" + k + "\"" : "div") + ' class="lp ' + (p.ok ? "ok" : "ko") + '"><i>' + (p.ok ? "✓" : "✕") + "</i><span><b>" + esc(p.t) + "</b>" + esc(p.d) + "</span>" + (anim ? '<em aria-hidden="true">▶</em>' : "") + "</" + (anim ? "button" : "div") + "></li>";
}).join("");
$("tpasos").hidden = false;
$("terr").hidden = true; $("errores").hidden = true;

$("src").innerHTML = (con3d ? "El movimiento del 3D se ha sacado del vídeo, fotograma a fotograma" + (g.mov.espejo ? " (en espejo: en el vídeo es zurdo)" : "") + ". " : "") + "Los pasos salen de lo que explica el jugador. Vídeo: " + esc(g.video.titulo) + " (" + esc(g.video.canal) + '). <a href="' + esc(g.video.url) + '" target="_blank" rel="noopener">Abrir en YouTube</a>';
$("ver").addEventListener("click", () => {
  const w = $("ytw");
  if (!w.firstChild) {
    const f = document.createElement("iframe");
    f.src = "https://www.youtube-nocookie.com/embed/" + g.video.id + "?rel=0&playsinline=1&start=" + (P[0].s || 0);
    f.allow = "encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.title = g.video.titulo;
    w.appendChild(f);
  }
  w.hidden = !w.hidden;
  $("ver").textContent = w.hidden ? "Ver el vídeo original" : "Ocultar el vídeo";
});

if (!con3d) {
  // sin 3D todavía: solo los pasos en texto y el vídeo de donde salen
  $("stage").hidden = true; $("ctl").hidden = true; $("prep").hidden = false;
  $("fuente").open = true;
  $("num").textContent = "";
  $("txt").textContent = "";
  $("dsc").textContent = "";
} else {
  // marcas de paso en la barra
  const N0 = () => (v3d ? v3d.N - 1 : 1);
  function marcas(N) {
    const box = $("marks");
    box.textContent = "";
    T.slice(1).forEach((x) => { const i = document.createElement("i"); i.style.left = (x.p.f[0] / (N - 1)) * 100 + "%"; box.appendChild(i); });
  }
  window.__marcas = marcas;
}

// ---------- paso actual según el fotograma ----------
function pasoEn(t) {
  let k = T[0] ? T[0].k : 0;
  for (const x of T) if (t >= x.p.f[0]) k = x.k;
  return k;
}
function pinta() {
  const p = P[cur];
  if (!con3d) return;
  $("num").textContent = "PASO " + (T.findIndex((x) => x.k === cur) + 1) + " DE " + T.length;
  $("txt").textContent = p.t;
  $("dsc").textContent = p.d;
  $("badge").className = "badge " + (p.ok ? "ok" : "ko");
  $("badge").innerHTML = "<span>" + (p.ok ? "✓" : "✕") + "</span>" + (p.ok ? "Así" : "Evítalo");
  document.querySelectorAll("#pasos button").forEach((b) => b.setAttribute("aria-current", Number(b.dataset.k) === cur ? "true" : "false"));
}
function setPlay(v) {
  playing = v;
  $("pp").classList.toggle("on", !v);
  $("pp").setAttribute("aria-label", v ? "Pausar" : "Reproducir");
  if (v3d) v3d.jugar(v);
}
function ir(k) {
  const p = P[k];
  if (!v3d || !p.f) return;
  v3d.set(p.f[0]); setPlay(true); cur = k; pinta();
}

if (con3d) {
  $("pasos").addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (b) { ir(Number(b.dataset.k)); $("stage").scrollIntoView({ block: "nearest", behavior: "smooth" }); } });
  addEventListener("keydown", (e) => {
    if (e.key === " " && e.target === document.body) { e.preventDefault(); setPlay(!playing); }
    else if (e.key === "ArrowRight" && v3d) { setPlay(false); v3d.set(v3d.t + 1); }
    else if (e.key === "ArrowLeft" && v3d) { setPlay(false); v3d.set(v3d.t - 1); }
  });
  $("pp").addEventListener("click", () => setPlay(!playing));
  $("spd").addEventListener("click", () => {
    slow = !slow;
    $("spd").textContent = slow ? "0,5×" : "1×";
    if (v3d) v3d.velocidad(slow ? 0.17 : 0.35);
  });
  // Barra: deslizar pausa y enseña el fotograma exacto
  const scr = $("scr");
  scr.addEventListener("input", () => { if (!v3d) return; arrastra = true; if (playing) setPlay(false); v3d.set((scr.value / 1000) * (v3d.N - 1)); });
  scr.addEventListener("change", () => { arrastra = false; });
  // Tocar el personaje pausa o sigue (girar con el dedo no cuenta como toque)
  let sx = 0, sy = 0, st = 0;
  $("v3d").addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
  $("v3d").addEventListener("pointerup", (e) => {
    $("hint").classList.add("off");
    if (Math.abs(e.clientX - sx) < 10 && Math.abs(e.clientY - sy) < 10 && performance.now() - st < 450) setPlay(!playing);
  });
  setInterval(() => {
    if (!v3d) return;
    if (!arrastra) $("scr").value = Math.round((v3d.t / (v3d.N - 1)) * 1000);
    const k = pasoEn(v3d.t);
    if (k !== cur) { cur = k; pinta(); }
  }, 60);
}

// ---------- 3D ----------
// La dirección con ?v= (según el contenido) la pone el despliegue en el HTML: así el móvil nunca se queda con un 3D viejo.
function metaUrl(n, por) { const m = document.querySelector('meta[name="' + n + '"]'); return (m && m.content) || por; }
async function arranca3d() {
  try {
    const [{ crear }, mod, mov] = await Promise.all([
      import(metaUrl("g3d", "/ayudapadel/golpe3d.js")),
      import(metaUrl("g3d-pj", "/ayudapadel/personaje.js")),
      fetch(g.mov.url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }),
    ]);
    mov.impacto = g.mov.impacto; mov.bola = g.mov.bola;
    const bin = Uint8Array.from(atob(mod.default), (c) => c.charCodeAt(0)).buffer;
    v3d = await crear($("v3d"), { modelo: bin, mov });
    window.__marcas && window.__marcas(v3d.N);
    $("cargando").remove();
    cur = pasoEn(0); pinta();
    if (m) ir(cur);
    setTimeout(() => $("hint").classList.add("off"), 3500);
  } catch (e) {
    $("cargando").textContent = "No se pudo cargar el 3D. Aquí tienes los pasos en texto.";
    $("fuente").open = true;
  }
}
if (con3d) arranca3d();
