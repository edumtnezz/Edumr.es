// Ficha de un golpe: el vídeo real de YouTube recortado a cada paso, en bucle.
// Deslizar = cambiar de paso, tocar = pausar, botón = mitad de velocidad.
{
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const seg = location.pathname.split("/").filter(Boolean);
  const id = seg[1] && seg[1] !== "golpe" ? seg[1] : new URLSearchParams(location.search).get("g") || "bandeja";
  const g = (window.AYUDA_GOLPES || []).find((x) => x.id === id) || (window.AYUDA_GOLPES || [])[0];
  const P = g.pasos;
  let cur = 0, player = null, playing = true, slow = false;
  const m = /^#p(\d+)$/.exec(location.hash);
  if (m) cur = Math.min(P.length - 1, Math.max(0, Number(m[1]) - 1));

  document.title = g.nombre + " · Ayuda Pádel";
  $("nombre").textContent = g.nombre;
  $("tipo").textContent = g.tipo;
  $("bars").innerHTML = P.map(() => "<i><b></b></i>").join("");
  const bars = [...document.querySelectorAll("#bars b")];
  $("pasos").innerHTML = P.map((p, k) => '<li><button type="button" class="' + (p.ok ? "ok" : "ko") + '" data-k="' + k + '"><i>' + (p.ok ? "✓" : "✕") + "</i>" + esc(p.t) + "</button></li>").join("");
  $("src").innerHTML = 'Vídeo: <a href="' + esc(g.video.url) + '" target="_blank" rel="noopener">' + esc(g.video.titulo) + "</a> (" + esc(g.video.canal) + ")";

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
    if (player && player.seekTo) { player.seekTo(P[cur].s, true); setPlay(true); }
  }
  function setPlay(v) {
    playing = v;
    $("pz").classList.toggle("on", !v);
    if (player && player.playVideo) v ? player.playVideo() : player.pauseVideo();
  }
  let sx = 0, sy = 0, st = 0;
  const t = $("touch");
  t.addEventListener("pointerdown", (e) => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
  t.addEventListener("pointerup", (e) => {
    const dx = e.clientX - sx, dy = e.clientY - sy;
    $("hint").classList.add("off");
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) ir(cur + (dx < 0 ? 1 : -1));
    else if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && performance.now() - st < 500) setPlay(!playing);
  });
  t.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setPlay(!playing); } });
  addEventListener("keydown", (e) => { if (e.key === "ArrowRight") ir(cur + 1); else if (e.key === "ArrowLeft") ir(cur - 1); });
  $("pasos").addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (b) ir(Number(b.dataset.k)); });
  $("spd").addEventListener("click", () => {
    slow = !slow;
    $("spd").textContent = slow ? "1×" : "0,5×";
    if (player && player.setPlaybackRate) player.setPlaybackRate(slow ? 0.5 : 1);
  });
  setTimeout(() => $("hint").classList.add("off"), 4000);

  // Bucle del tramo y barra de progreso
  setInterval(() => {
    if (!player || !player.getCurrentTime) return;
    const p = P[cur], now = player.getCurrentTime();
    if (now >= p.e || now < p.s - 1) player.seekTo(p.s, true);
    bars.forEach((b, k) => { b.style.width = (k < cur ? 100 : k === cur ? Math.max(0, Math.min(100, ((now - p.s) / (p.e - p.s)) * 100)) : 0) + "%"; });
  }, 120);

  window.onYouTubeIframeAPIReady = () => {
    player = new YT.Player("yt", {
      host: "https://www.youtube-nocookie.com",
      videoId: g.video.id,
      playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, start: P[cur].s, disablekb: 1, iv_load_policy: 3 },
      events: {
        onReady: (e) => { e.target.mute(); e.target.seekTo(P[cur].s, true); e.target.playVideo(); const c = $("cargando"); if (c) c.remove(); },
        onError: () => { const c = $("cargando"); if (c) c.textContent = "No se pudo cargar el vídeo. Ábrelo en YouTube con el enlace de abajo."; },
      },
    });
  };
  pinta();
  const s = document.createElement("script");
  s.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(s);
}
