/* EduMR.es · web principal. Tema claro/oscuro, pantallas de las demos y versión de JassTrack. */
(function () {
  var d = document, root = d.documentElement;

  /* Tema: se guarda en el navegador con la misma clave de siempre ("theme"). */
  var meta = d.querySelector('meta[name="theme-color"]');
  function pinta() {
    var oscuro = root.getAttribute("data-theme") === "dark";
    if (meta) meta.setAttribute("content", oscuro ? "#0a0c10" : "#edeff2");
  }
  pinta();
  var btn = d.getElementById("tema");
  if (btn) {
    btn.addEventListener("click", function () {
      var n = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", n);
      try { localStorage.setItem("theme", n); } catch (e) {}
      pinta();
    });
  }

  /* Demos: tocar una pantalla de la lista cambia la imagen del marco. */
  d.addEventListener("click", function (e) {
    var p = e.target.closest ? e.target.closest(".paso") : null;
    if (!p || p.getAttribute("aria-pressed") === "true") return;
    var demo = p.closest(".demo");
    var img = demo && demo.querySelector(".marco img");
    if (!img) return;
    var botones = demo.querySelectorAll(".paso");
    for (var i = 0; i < botones.length; i++) botones[i].setAttribute("aria-pressed", botones[i] === p ? "true" : "false");
    var src = p.getAttribute("data-img");
    var alt = p.getAttribute("data-alt") || "";
    var siguiente = new Image();
    img.classList.add("fuera");
    siguiente.onload = siguiente.onerror = function () {
      img.setAttribute("src", src);
      img.setAttribute("alt", alt);
      img.classList.remove("fuera");
    };
    siguiente.src = src;
  });

  /* JassTrack: la versión sale de version.json; si falla se queda el texto de la página. */
  var ver = d.getElementById("ver");
  if (ver && window.fetch) {
    fetch("/jasstrack/version.json", { cache: "no-cache" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.versionName) ver.textContent = "Versión " + j.versionName; })
      .catch(function () {});
  }
})();
