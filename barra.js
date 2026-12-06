/* Barra común de EduMR.es (Pádel y Fantasy): el botón ☰ del móvil (enlaces de la web)
   y las ventanitas «Juegos» y «Más» de la barra de cristal de cada sección. */
(function () {
  function cerrarPops(salvo) {
    document.querySelectorAll(".gd-pop").forEach(function (p) {
      if (p === salvo || p.hidden) return;
      p.hidden = true;
      var b = document.querySelector('[data-pop="' + p.id + '"]');
      if (b) b.setAttribute("aria-expanded", "false");
    });
  }
  function cerrarMenu() {
    var gb = document.querySelector(".gb.abierto");
    if (!gb) return;
    gb.classList.remove("abierto");
    var m = gb.querySelector(".gb-menu");
    if (m) m.setAttribute("aria-expanded", "false");
  }
  document.addEventListener("click", function (e) {
    var t = e.target;
    var menu = t.closest && t.closest(".gb-menu");
    if (menu) {
      var gb = menu.closest(".gb");
      var abre = !gb.classList.contains("abierto");
      gb.classList.toggle("abierto", abre);
      menu.setAttribute("aria-expanded", abre ? "true" : "false");
      cerrarPops();
      return;
    }
    if (!(t.closest && t.closest(".gb-links"))) cerrarMenu();
    var b = t.closest && t.closest("[data-pop]");
    if (b) {
      var p = document.getElementById(b.getAttribute("data-pop"));
      if (!p) return;
      cerrarPops(p);
      p.hidden = !p.hidden;
      b.setAttribute("aria-expanded", p.hidden ? "false" : "true");
      return;
    }
    var dentro = t.closest && t.closest(".gd-pop");
    // Tocar fuera, o tocar una opción de dentro, la cierra
    if (!dentro || (t.closest && t.closest("a, button"))) cerrarPops();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { cerrarPops(); cerrarMenu(); }
  });
})();
