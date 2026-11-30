/* Palas · edumr.es — catálogo, ficha, analizador de anuncios y comparador.
   Datos: window.PALAS (padel/datos.js, sacado de Padelful). Nada se inventa: sin dato = «sin dato». */
(function () {
  "use strict";
  var D = window.PALAS || { list: [] };
  var L = D.list || [];
  var BY = {};
  L.forEach(function (p) { BY[p.i] = p; });
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var eur = function (n) { return n == null ? "" : (Math.round(n) === n ? n : n.toFixed(2).replace(".", ",")) + " €"; };
  var norm = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- Iconos ---------- */
  var FORMAS = { "Redonda": "M12 3c4.6 0 7 3.3 7 7.4 0 4.5-3 8-7 8.6-4-.6-7-4.1-7-8.6C5 6.3 7.4 3 12 3Z", "Lágrima": "M12 3c4 0 6.2 3.4 5.4 8-.6 3.3-2.7 6-4.2 8h-2.4c-1.5-2-3.6-4.7-4.2-8C5.8 6.4 8 3 12 3Z", "Diamante": "M12 2.6 18.6 10l-3.6 9h-6L5.4 10Z" };
  function icoForma(f) {
    var d = FORMAS[f]; if (!d) return "";
    return '<svg viewBox="0 0 24 30" aria-hidden="true"><path d="' + d + '"/><path d="M10.6 19h2.8v8.4h-2.8z"/></svg>';
  }
  var SIL = '<svg class="sil" viewBox="0 0 24 30" aria-hidden="true"><path d="' + FORMAS["Lágrima"] + '"/><path d="M10.6 19h2.8v8.4h-2.8z"/></svg>';
  var I_MAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var I_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var I_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var I_ATRAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var I_CMP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16M16 4v16M3 8h5M16 16h5"/></svg>';

  function img(p, size) {
    if (!p || !p.img) return null;
    if (p.img === 1) return "https://www.padelful.com/images/rackets/variants/" + p.i + "-" + size + ".webp";
    return p.img;
  }
  function foto(p, size, cls) {
    var u = img(p, size);
    return u ? '<img' + (cls ? ' class="' + cls + '"' : "") + ' src="' + esc(u) + '" alt="' + esc(p.n) + '" loading="lazy" decoding="async">' : SIL;
  }
  // Una imagen que no carga se cambia por la silueta (sin atributos onerror: la CSP no los permite)
  document.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG" && !t.dataset.f && t.id !== "prev") { t.dataset.f = 1; var s = document.createElement("span"); s.innerHTML = SIL; t.replaceWith(s.firstChild); }
  }, true);

  // La CSP del sitio no permite atributos style: los anchos de las barras se ponen desde JS
  function anchos(root) { (root || document).querySelectorAll("[data-w]").forEach(function (b) { b.style.width = Math.max(0, Math.min(100, +b.dataset.w)) + "%"; }); }

  /* ---------- Reglas a la vista (siempre con dato real detrás) ---------- */
  var TACTOS = ["Blando", "Medio-Blando", "Medio", "Medio-Duro", "Duro"];
  function gama(p) {
    if (p.p == null) return null;
    return p.p >= 250 ? "Alta" : p.p >= 150 ? "Media" : "De iniciación";
  }
  // Guía de Padelful sobre epicondilitis: diamante duro y balance alto es lo menos recomendable; redonda o lágrima con tacto blando, lo más amable.
  function codo(p) {
    var duro = p.t === "Duro" || p.t === "Medio-Duro", blando = p.t === "Blando" || p.t === "Medio-Blando";
    if (!p.t || !p.f) return null;
    if (p.f === "Diamante" && duro) return { c: "mal", t: p.bn === "Alto" ? "Exigente: diamante, dura y balance alto" : "Exigente: diamante y dura" };
    if ((p.f === "Redonda" || p.f === "Lágrima") && blando) return { c: "ok", t: "Amable: " + p.f.toLowerCase() + " y tacto " + p.t.toLowerCase() };
    return { c: "", t: "Normal" };
  }
  var GUIA_CODO = "https://www.padelful.com/es/palas-padel-epicondilitis";
  function veredictoPrecio(pide, p) {
    if (!pide || !p || p.h == null) return null;
    var r = pide / p.h;
    return { r: r, nivel: r <= 0.75 ? 0 : r <= 1 ? 1 : 2, pct: Math.round((1 - r) * 100) };
  }

  /* ---------- Estado ---------- */
  var cmp = store.get("palas:cmp", []).filter(function (id) { return BY[id]; }).slice(0, 4);
  var F = { forma: [], tacto: [], anio: [], precio: false };
  var Q = "", ORD = "destacadas", MOSTRAR = 24, scrollCat = 0;

  function guardaCmp() { store.set("palas:cmp", cmp); var c = $("#cmpCnt"); c.textContent = cmp.length; c.hidden = !cmp.length; }
  function toggleCmp(id) {
    var i = cmp.indexOf(id);
    if (i >= 0) cmp.splice(i, 1); else { if (cmp.length >= 4) cmp.shift(); cmp.push(id); }
    guardaCmp();
    return cmp.indexOf(id) >= 0;
  }

  /* ---------- Navegación sin recargas ---------- */
  function url(st) {
    if (st.p) return "/padel/?p=" + encodeURIComponent(st.p);
    if (st.v === "analizar") return "/padel/?v=analizar";
    if (st.v === "comparar") return "/padel/?v=comparar";
    return "/padel/";
  }
  function leeUrl() {
    var u = new URLSearchParams(location.search);
    if (u.get("c")) { var ids = u.get("c").split(",").filter(function (x) { return BY[x]; }); if (ids.length) { cmp = ids.slice(0, 4); guardaCmp(); } }
    if (u.get("p") && BY[u.get("p")]) return { p: u.get("p") };
    var v = u.get("v");
    return { v: v === "analizar" || v === "comparar" ? v : "catalogo" };
  }
  function ir(st, reemplazar) {
    if (!$("#v-catalogo").hidden) scrollCat = window.scrollY;
    history[reemplazar ? "replaceState" : "pushState"](st, "", url(st));
    pinta(st);
  }
  function pinta(st) {
    var v = st.p ? "ficha" : st.v;
    ["catalogo", "ficha", "analizar", "comparar"].forEach(function (k) { $("#v-" + k).hidden = k !== v; });
    document.querySelectorAll(".tab").forEach(function (t) { t.classList.toggle("on", t.dataset.go === (v === "ficha" ? "catalogo" : v)); });
    if (v === "catalogo") { pintaCatalogo(); window.scrollTo(0, scrollCat); }
    else window.scrollTo(0, 0);
    if (v === "ficha") pintaFicha(BY[st.p]);
    if (v === "comparar") pintaComparar();
    document.title = (v === "ficha" ? BY[st.p].n + " · " : v === "analizar" ? "Analizar anuncio · " : v === "comparar" ? "Comparar · " : "") + "Palas · edumr.es";
  }
  window.addEventListener("popstate", function (e) { pinta(e.state || leeUrl()); });
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-go]");
    if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); ir({ v: a.dataset.go }); return; }
    var f = e.target.closest("[data-ficha]");
    if (f && !e.metaKey && !e.ctrlKey) { e.preventDefault(); ir({ p: f.dataset.ficha }); return; }
    var c = e.target.closest("[data-cmp]");
    if (c) {
      e.preventDefault();
      var on = toggleCmp(c.dataset.cmp);
      document.querySelectorAll('[data-cmp="' + c.dataset.cmp + '"]').forEach(function (b) {
        b.setAttribute("aria-pressed", on);
        if (b.classList.contains("btn-sec")) b.innerHTML = (on ? I_OK + "En comparar" : I_CMP + "Comparar");
        else b.querySelector("span").innerHTML = on ? I_OK : I_MAS;
      });
      if (!$("#v-comparar").hidden) pintaComparar();
    }
  });

  /* ---------- Catálogo ---------- */
  var ANIOS = (function () {
    var s = {}; L.forEach(function (p) { if (p.y) s[p.y] = (s[p.y] || 0) + 1; });
    return Object.keys(s).filter(function (y) { return s[y] >= 10; }).sort().reverse().slice(0, 6);
  })();
  function pintaFiltros() {
    var h = "";
    ["Redonda", "Lágrima", "Diamante"].forEach(function (f) { h += '<button type="button" class="chip' + (F.forma.indexOf(f) >= 0 ? " on" : "") + '" data-f="forma" data-val="' + f + '" aria-pressed="' + (F.forma.indexOf(f) >= 0) + '">' + icoForma(f) + f + "</button>"; });
    h += '<span class="chip-sep"></span>';
    ["Blando", "Medio", "Duro"].forEach(function (t) { var on = F.tacto.indexOf(t) >= 0; h += '<button type="button" class="chip' + (on ? " on" : "") + '" data-f="tacto" data-val="' + t + '" aria-pressed="' + on + '">' + t + "</button>"; });
    h += '<span class="chip-sep"></span>';
    ANIOS.forEach(function (y) { var on = F.anio.indexOf(y) >= 0; h += '<button type="button" class="chip' + (on ? " on" : "") + '" data-f="anio" data-val="' + y + '" aria-pressed="' + on + '">' + y + "</button>"; });
    h += '<span class="chip-sep"></span><button type="button" class="chip' + (F.precio ? " on" : "") + '" data-f="precio" aria-pressed="' + F.precio + '">Con precio hoy</button>';
    $("#filtros").innerHTML = h;
  }
  $("#filtros").addEventListener("click", function (e) {
    var b = e.target.closest(".chip"); if (!b) return;
    var g = b.dataset.f;
    if (g === "precio") F.precio = !F.precio;
    else { var a = F[g], i = a.indexOf(b.dataset.val); if (i >= 0) a.splice(i, 1); else a.push(b.dataset.val); }
    MOSTRAR = 24; pintaFiltros(); pintaRejilla();
  });
  // «Blando» incluye medio-blando; «Duro» incluye medio-duro
  function tactoGrupo(t) { return !t ? null : /Blando/.test(t) ? "Blando" : /Duro/.test(t) ? "Duro" : "Medio"; }
  function filtra() {
    var q = norm(Q).split(" ").filter(Boolean);
    var r = L.filter(function (p) {
      if (F.forma.length && F.forma.indexOf(p.f) < 0) return false;
      if (F.tacto.length && F.tacto.indexOf(tactoGrupo(p.t)) < 0) return false;
      if (F.anio.length && F.anio.indexOf(String(p.y)) < 0) return false;
      if (F.precio && p.h == null) return false;
      if (q.length) { var t = p._q || (p._q = norm(p.n + " " + p.m + " " + (p.j || ""))); for (var i = 0; i < q.length; i++) if (t.indexOf(q[i]) < 0) return false; }
      return true;
    });
    var n = function (x) { return x == null ? -1 : x; };
    var cmpf = {
      // Destacadas: primero las que se venden hoy en tiendas (las que más vas a ver), luego las más nuevas y con mejor nota
      destacadas: function (a, b) { return (b.h != null) - (a.h != null) || (b.ve ? 1 : 0) - (a.ve ? 1 : 0) || n(b.y) - n(a.y) || n(b.s) - n(a.s); },
      nuevas: function (a, b) { return n(b.y) - n(a.y) || n(b.s) - n(a.s); },
      nota: function (a, b) { return n(b.s) - n(a.s); },
      potencia: function (a, b) { return n(b.r && b.r[0]) - n(a.r && a.r[0]); },
      control: function (a, b) { return n(b.r && b.r[1]) - n(a.r && a.r[1]); },
      barata: function (a, b) { return (a.h == null ? 1e9 : a.h) - (b.h == null ? 1e9 : b.h); },
      rebaja: function (a, b) { var ra = a.h && a.p ? a.h / a.p : 9, rb = b.h && b.p ? b.h / b.p : 9; return ra - rb; }
    }[ORD];
    return r.sort(cmpf);
  }
  function tarjeta(p) {
    var on = cmp.indexOf(p.i) >= 0;
    var precio = p.h != null ? "<b>" + eur(p.h) + "</b>" + (p.p && p.p > p.h ? "<s>" + eur(p.p) + "</s>" : "") : p.p != null ? "<b>" + eur(p.p) + "</b><span class=\"sd\">PVP</span>" : '<span class="sd">Sin precio</span>';
    return '<article class="pc"><a href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '">' +
      '<div class="foto">' + foto(p, 256) + (p.s != null ? '<span class="nota" title="Nota de Padelful">' + Math.round(p.s) + "</span>" : "") + "</div>" +
      '<div class="pc-txt"><span class="pc-m">' + esc(p.m || "") + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + "</span>" +
      '<span class="pc-t">' + esc([p.f, p.t].filter(Boolean).join(" · ")) + "</span>" +
      '<span class="pc-p">' + precio + "</span></div></a>" +
      '<button type="button" class="add" data-cmp="' + esc(p.i) + '" aria-pressed="' + on + '" aria-label="Añadir ' + esc(p.n) + ' a comparar"><span>' + (on ? I_OK : I_MAS) + "</span></button></article>";
  }
  function pintaRejilla() {
    var r = filtra();
    $("#resN").textContent = r.length + (r.length === 1 ? " pala" : " palas");
    $("#rejilla").innerHTML = r.length ? r.slice(0, MOSTRAR).map(tarjeta).join("") : '<p class="vacio">Ninguna pala con esos filtros.</p>';
    $("#mas").hidden = r.length <= MOSTRAR;
  }
  var pintado = false;
  function pintaCatalogo() { if (!pintado) { pintaFiltros(); pintado = true; } pintaRejilla(); }
  var tq;
  $("#q").addEventListener("input", function (e) { clearTimeout(tq); tq = setTimeout(function () { Q = e.target.value; MOSTRAR = 24; pintaRejilla(); }, 120); });
  $("#orden").addEventListener("change", function (e) { ORD = e.target.value; MOSTRAR = 24; pintaRejilla(); });
  $("#mas").addEventListener("click", function () { MOSTRAR += 24; pintaRejilla(); });

  /* ---------- Ficha ---------- */
  function seg(lab, ops, val, extra) {
    var sin = val == null || ops.indexOf(val) < 0;
    return '<div class="bloque"><div class="lab">' + lab + (extra ? "<small>" + extra + "</small>" : "") + '</div><div class="seg' + (sin ? " sin" : "") + '">' +
      ops.map(function (o) { return '<div class="' + (o === val ? "on" : "") + '">' + (lab === "Forma" ? icoForma(o) : "") + esc(o) + "</div>"; }).join("") + "</div></div>";
  }
  function dato(lab, val, cls, link) {
    if (val == null || val === "") return '<div class="dato sin"><small>' + lab + "</small><b>sin dato</b></div>";
    return '<div class="dato"><small>' + lab + '</small><b class="' + (cls || "") + '">' + esc(val) + "</b>" + (link || "") + "</div>";
  }
  function barras(p) {
    if (!p.r) return '<div class="dato sin"><small>Rendimiento</small><b>sin dato</b></div>';
    var n = ["Potencia", "Control", "Rebote", "Manejo", "Punto dulce"], mx = Math.max.apply(null, p.r.filter(function (x) { return x != null; }));
    return '<div class="bloque"><div class="lab">Rendimiento<small>notas de Padelful, sobre 100</small></div><div class="barras">' +
      p.r.map(function (v, i) { return v == null ? "" : '<div class="barra' + (v === mx ? " top" : "") + '"><span>' + n[i] + '</span><i><b data-w="' + v + '"></b></i><em>' + Math.round(v) + "</em></div>"; }).join("") + "</div></div>";
  }
  function cajas(p) {
    var a = p.p != null ? '<div class="caja"><small>Precio de salida (PVP)</small><b>' + eur(p.p) + '</b><span class="pie-c">recomendado por la marca</span></div>' : '<div class="caja sin"><small>Precio de salida (PVP)</small><b>sin dato</b></div>';
    var b = p.h != null ? '<div class="caja"><small>Nueva hoy, desde</small><b>' + eur(p.h) + '</b><span class="pie-c">' + esc((p.ht ? p.ht + " · " : "") + (p.hf || "")) + "</span></div>" : '<div class="caja sin"><small>Nueva hoy</small><b>sin dato</b></div>';
    return a + b;
  }
  function cajasPrecio(p) { return '<div class="bloque"><div class="lab">Precio<small>2.ª mano: sin fuente fiable</small></div><div class="precios" id="cajasPrecio">' + cajas(p) + "</div></div>"; }
  function pintaFicha(p) {
    var on = cmp.indexOf(p.i) >= 0, cd = codo(p), g = gama(p);
    var tags = (p.y ? '<span class="tag lima">' + p.y + "</span>" : "") + (p.j ? '<span class="tag ink">' + esc(p.j) + "</span>" : "") + (p.ve ? '<span class="tag">Muy vendida</span>' : "");
    $("#v-ficha").innerHTML =
      '<button type="button" class="bk" data-go="catalogo"><i>' + I_ATRAS + "</i>Catálogo</button>" +
      '<div class="fi"><div class="fi-foto">' + foto(p, 512) + '<div class="fi-tags">' + tags + "</div></div>" +
      '<div class="bloque fi-der">' +
        '<div class="fi-cab"><span class="pc-m">' + esc(p.m || "") + '</span><h1 class="fi-n">' + esc(p.mo || p.n) + "</h1>" +
          (p.v ? '<p class="fi-ver">«' + esc(p.v) + '» <cite>— Padelful</cite></p>' : "") + "</div>" +
        seg("Forma", ["Redonda", "Lágrima", "Diamante"], p.f) +
        seg("Tacto", TACTOS, p.t) +
        seg("Balance", ["Bajo", "Medio", "Alto"], p.bn, p.b && !p.bn ? p.b : (p.bn ? "" : "sin dato")) +
        barras(p) +
        cajasPrecio(p) +
        '<div class="datos">' +
          dato("Peso", p.w) + dato("Gama (por su PVP)", g) +
          dato("Codo y muñeca", cd && cd.t, cd && cd.c, cd ? '<a href="' + GUIA_CODO + '" target="_blank" rel="noopener">Según la guía de Padelful</a>' : "") +
          dato("Ventas", p.ve, "", p.vs ? '<a href="' + esc(p.vs) + '" target="_blank" rel="noopener">Fuente</a>' : "") +
          dato("Núcleo", p.nu) + dato("Caras", p.ca) + dato("Marco", p.ma) + dato("Jugador", p.j) +
        "</div>" +
        '<div class="acciones"><button type="button" class="btn-sec" data-cmp="' + esc(p.i) + '" aria-pressed="' + on + '">' + (on ? I_OK + "En comparar" : I_CMP + "Comparar") + "</button>" +
        '<a class="btn-sec" href="https://www.padelful.com/es/padel/' + encodeURIComponent(p.i) + '" target="_blank" rel="noopener">Ver en Padelful</a></div>' +
      "</div></div>";
    anchos($("#v-ficha"));
    precioVivo(p);
  }
  // Precio del día: se pide al servidor (copia de 12 h). Si falla, se queda el guardado.
  var pedidos = {};
  function precioVivo(p) {
    if (pedidos[p.i]) return;
    pedidos[p.i] = 1;
    fetch("/api/padel/precio?id=" + encodeURIComponent(p.i)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d || !d.ok) return;
      var cambia = false;
      if (d.pvp != null && d.pvp !== p.p) { p.p = d.pvp; cambia = true; }
      if (d.hoy != null && (d.hoy !== p.h || d.fecha !== p.hf)) { p.h = d.hoy; p.ht = d.tienda; p.hf = d.fecha; cambia = true; }
      if (cambia && !$("#v-ficha").hidden && $("#cajasPrecio") && history.state && history.state.p === p.i) $("#cajasPrecio").innerHTML = cajas(p);
    }).catch(function () {});
  }

  /* ---------- Comparar ---------- */
  function pintaComparar() {
    var ps = cmp.map(function (id) { return BY[id]; }).filter(Boolean);
    var buscador = '<div class="cmp-add"><label class="sr" for="cmpQ">Añadir pala</label><input id="cmpQ" type="search" placeholder="' + (ps.length >= 4 ? "Máximo 4: quita una para añadir" : "Añade una pala: escribe su nombre") + '" autocomplete="off"' + (ps.length >= 4 ? " disabled" : "") + '><div class="sug" id="sug" hidden></div></div>';
    var h = '<h1 class="h-vista">Comparar</h1>' + buscador;
    if (!ps.length) {
      h += '<div class="cmp-vacio">' + I_CMP + '<p>Añade hasta 4 palas con el botón + del catálogo o con el buscador.</p><a class="btn-prim" href="/padel/" data-go="catalogo">Ir al catálogo</a></div>';
      $("#v-comparar").innerHTML = h; conectaBuscador(); return;
    }
    var nc = Math.max(2, ps.length);
    var cols = "c" + nc;
    h += '<div class="cmp-wrap"><div class="cmp"><div class="cmp-cab ' + cols + '">' +
      ps.map(function (p) {
        return '<div class="cmp-col"><a href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '" class="sinsub"><div class="foto">' + foto(p, 256) + '</div><div class="pc-txt"><span class="pc-m">' + esc(p.m || "") + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + "</span></div></a>" +
          '<button type="button" class="quita" data-cmp="' + esc(p.i) + '" aria-label="Quitar ' + esc(p.n) + '"><span>' + I_X + "</span></button></div>";
      }).join("") + (ps.length < 2 ? '<label class="cmp-col cmp-hueco" for="cmpQ">' + I_MAS + "<span>Añade otra pala</span></label>" : "") + "</div>";
    var filas = [
      ["Forma", function (p) { return p.f; }],
      ["Tacto", function (p) { return p.t; }],
      ["Balance", function (p) { return p.bn || p.b; }],
      ["Peso", function (p) { return p.w; }],
      ["Nota Padelful", function (p) { return p.s == null ? null : Math.round(p.s); }, 1],
      ["Potencia", function (p) { return p.r && p.r[0]; }, 1],
      ["Control", function (p) { return p.r && p.r[1]; }, 1],
      ["Rebote", function (p) { return p.r && p.r[2]; }, 1],
      ["Manejo", function (p) { return p.r && p.r[3]; }, 1],
      ["Punto dulce", function (p) { return p.r && p.r[4]; }, 1],
      ["PVP", function (p) { return p.p; }, 2],
      ["Nueva hoy desde", function (p) { return p.h; }, 2],
      ["Codo y muñeca", function (p) { var c = codo(p); return c && c.t.split(":")[0]; }],
      ["Núcleo", function (p) { return p.nu; }],
      ["Caras", function (p) { return p.ca; }],
      ["Jugador", function (p) { return p.j; }]
    ];
    filas.forEach(function (f) {
      var vals = ps.map(f[1]);
      var con = vals.filter(function (v) { return v != null && v !== ""; });
      var mejor = null;
      if (f[2] === 1 && con.length > 1) mejor = Math.max.apply(null, con);
      if (f[2] === 2 && con.length > 1) mejor = f[0] === "Nueva hoy desde" ? Math.min.apply(null, con) : null;
      // Texto: en lima la que se sale de lo que tienen las demás (si las demás coinciden)
      var moda = null;
      if (!f[2] && con.length > 1) { var cu = {}; con.forEach(function (v) { cu[v] = (cu[v] || 0) + 1; }); var top = Object.keys(cu).sort(function (a, b) { return cu[b] - cu[a]; })[0]; if (cu[top] >= 2 && cu[top] < con.length) moda = top; if (con.length === 2 && String(con[0]) !== String(con[1])) moda = "__dos"; }
      h += '<div class="fila"><div class="lab">' + f[0] + '</div><div class="celdas ' + cols + '">' + vals.concat(ps.length < 2 ? ["__hueco"] : []).map(function (v) {
        if (v === "__hueco") return "<div></div>";
        if (v == null || v === "") return '<div class="celda sin">sin dato</div>';
        var dif = (mejor != null && v === mejor && con.some(function (x) { return x !== mejor; })) || (moda != null && String(v) !== moda);
        var inner = f[2] === 1 ? '<span class="mb"><i><b data-w="' + v + '"></b></i>' + Math.round(v) + "</span>" : f[2] === 2 ? eur(v) : esc(v);
        return '<div class="celda' + (dif ? " dif" : "") + '">' + inner + "</div>";
      }).join("") + "</div></div>";
    });
    h += '</div></div><p class="leyenda"><i></i>En lima: lo que la distingue de las demás; en notas, la mejor; en precio, la más barata.</p>';
    $("#v-comparar").innerHTML = h;
    anchos($("#v-comparar"));
    conectaBuscador();
  }
  function busca(q, n) {
    var t = norm(q).split(" ").filter(Boolean); if (!t.length) return [];
    return L.filter(function (p) { var s = p._q || (p._q = norm(p.n + " " + p.m + " " + (p.j || ""))); return t.every(function (w) { return s.indexOf(w) >= 0; }); })
      .sort(function (a, b) { return (b.y || 0) - (a.y || 0); }).slice(0, n || 6);
  }
  function conectaBuscador() {
    var inp = $("#cmpQ"), sug = $("#sug"); if (!inp) return;
    inp.addEventListener("input", function () {
      var r = busca(inp.value, 6).filter(function (p) { return cmp.indexOf(p.i) < 0; });
      sug.hidden = !r.length;
      sug.innerHTML = r.map(function (p) { return '<button type="button" data-cmp="' + esc(p.i) + '">' + (img(p, 128) ? '<img src="' + esc(img(p, 128)) + '" alt="">' : "") + "<span>" + esc(p.n) + "</span></button>"; }).join("");
    });
  }

  /* ---------- Analizar anuncio ---------- */
  var IMG = null;
  function cargaImagen(file) {
    if (!file || !/^image\//.test(file.type)) return;
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 1400, w = im.width, h = im.height, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        IMG = c.toDataURL("image/jpeg", 0.82);
        var pv = $("#prev"); pv.src = IMG; pv.hidden = false; $("#dropIn").hidden = true;
        $("#analizar").disabled = false; $("#resultado").innerHTML = "";
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  $("#foto").addEventListener("change", function (e) { cargaImagen(e.target.files[0]); });
  document.addEventListener("paste", function (e) {
    var it = [].slice.call((e.clipboardData || {}).items || []).filter(function (x) { return /^image\//.test(x.type); })[0];
    if (it) { if ($("#v-analizar").hidden) ir({ v: "analizar" }); cargaImagen(it.getAsFile()); }
  });
  var drop = $("#drop");
  ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("sobre"); }); });
  ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("sobre"); }); });
  drop.addEventListener("drop", function (e) { e.preventDefault(); cargaImagen(e.dataTransfer.files[0]); });

  // Empareja lo que lee la IA con el catálogo: mismas palabras, misma marca, mismo año
  function empareja(l) {
    var marca = norm(l.marca), modelo = norm(l.modelo), anio = String(l.anio || "").match(/20\d\d/);
    var tk = (marca + " " + modelo).split(" ").filter(function (w) { return w && w !== "pala" && w !== "padel"; });
    if (!tk.length) return [];
    return L.map(function (p) {
      var s = p._q || (p._q = norm(p.n + " " + p.m + " " + (p.j || "")));
      var ws = s.split(" "), sc = 0;
      tk.forEach(function (w) { if (ws.indexOf(w) >= 0) sc += /\d/.test(w) ? 3 : 2; else if (w.length > 3 && s.indexOf(w) >= 0) sc += 1; });
      if (marca && norm(p.m) === marca) sc += 2;
      if (anio && String(p.y) === anio[0]) sc += 3;
      var sobran = ws.filter(function (w) { return tk.indexOf(w) < 0 && !/^20\d\d$/.test(w); }).length;
      return { p: p, sc: sc - sobran * 0.3 };
    }).filter(function (x) { return x.sc >= 4; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 8);
  }
  var ULT = null;
  $("#analizar").addEventListener("click", function () {
    if (!IMG) return;
    var btn = this; btn.disabled = true;
    $("#resultado").innerHTML = '<div class="cargando"><i></i>Leyendo la captura…</div>';
    fetch("/api/padel/analizar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ img: IMG }) })
      .then(function (r) { return r.json().catch(function () { return { error: "Respuesta no válida" }; }); })
      .then(function (d) {
        btn.disabled = false;
        if (!d || !d.ok) { $("#resultado").innerHTML = '<div class="error">' + esc((d && d.error) || "No se pudo analizar.") + "</div>"; return; }
        var l = d.lectura || {};
        if (l.precio && !$("#pide").value) $("#pide").value = l.precio;
        var cand = empareja(l);
        // Dudosa si la lectura es poco segura o si hay otra pala con la misma puntuación (p. ej. solo «Metalbone», sin versión)
        var duda = !cand.length || l.confianza === "baja" || (cand[1] && cand[1].sc >= cand[0].sc - 0.5);
        ULT = { l: l, cand: cand, elegida: cand[0] ? cand[0].p.i : null, duda: duda };
        pintaResultado();
      })
      .catch(function () { btn.disabled = false; $("#resultado").innerHTML = '<div class="error">Sin conexión con el analizador. Prueba otra vez.</div>'; });
  });
  $("#pide").addEventListener("input", function () { if (ULT) pintaResultado(); });
  function pintaResultado() {
    var l = ULT.l, p = BY[ULT.elegida], pide = parseFloat(String($("#pide").value).replace(",", ".")) || null;
    var leido = [l.marca, l.modelo, l.anio].filter(Boolean).join(" ") || "No se distingue el modelo";
    var h = "";
    h += '<div class="det"><div class="mini">' + (p ? foto(p, 256) : SIL) + '</div><div class="det-t"><small>' + (!p ? "No está en el catálogo" : ULT.duda && !ULT.tocada ? "Puede ser esta: confírmala abajo" : "Es esta pala") + '</small><span class="pc-n">' + esc(p ? p.n : leido) + "</span>" +
      "<small>La captura dice: " + esc(leido) + (l.confianza ? " · seguridad " + esc(l.confianza) : "") + "</small></div></div>";
    if (ULT.cand.length) {
      h += '<div class="otra"><label class="lab" for="otraSel">' + (ULT.duda && !ULT.tocada ? "Hay varias parecidas: elige la del anuncio" : "¿No es esa? Elige la buena") + '</label><select id="otraSel">' +
        ULT.cand.map(function (c) { return '<option value="' + esc(c.p.i) + '"' + (c.p.i === ULT.elegida ? " selected" : "") + ">" + esc(c.p.n) + "</option>"; }).join("") + '<option value="">Ninguna de estas</option></select></div>';
    }
    // Precio
    var v = veredictoPrecio(pide, p);
    h += '<div class="tarj"><div class="lab">Precio</div>' +
      '<div class="vs"><div><small>Piden</small><b>' + (pide ? eur(pide) : "—") + '</b></div><div><small>Nueva hoy desde</small><b>' + (p && p.h != null ? eur(p.h) : "—") + "</b></div></div>" +
      '<div class="verd"><div class="' + (v && v.nivel === 0 ? "on v-bien" : "") + '">Buen precio</div><div class="' + (v && v.nivel === 1 ? "on" : "") + '">Normal</div><div class="' + (v && v.nivel === 2 ? "on v-mal" : "") + '">Cara</div></div>' +
      '<p class="nota-p">' + (v ? (v.pct > 0 ? v.pct + " % menos que nueva" : v.pct === 0 ? "Lo mismo que nueva" : Math.abs(v.pct) + " % más que nueva") + (p.ht ? " en " + esc(p.ht) : "") + (p.hf ? " (" + esc(p.hf) + ")" : "") + ". Buen precio = 25 % o más por debajo." : !pide ? "Escribe lo que piden para compararlo." : "Esta pala no tiene precio de tienda hoy: no hay con qué comparar.") + "</p></div>";
    // ¿Original?
    var al = (l.alertas || []).filter(Boolean);
    var est = al.length ? 2 : l.confianza === "alta" ? 0 : 1;
    h += '<div class="tarj"><div class="lab">¿Original?</div><div class="verd"><div class="' + (est === 0 ? "on v-bien" : "") + '">Nada raro a la vista</div><div class="' + (est === 1 ? "on" : "") + '">No se puede asegurar</div><div class="' + (est === 2 ? "on v-mal" : "") + '">Revisa esto</div></div>' +
      (al.length ? '<ul class="alertas">' + al.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") +
      '<p class="nota-p">Con una foto nadie puede asegurar que es original. Compara los detalles con la foto oficial.</p>' +
      (p ? '<div class="dos"><figure><div class="ph"><img src="' + IMG + '" alt="Foto del anuncio"></div><figcaption>Anuncio</figcaption></figure><figure><div class="ph">' + foto(p, 512, "of") + "</div><figcaption>Oficial</figcaption></figure></div>" : "") + "</div>";
    if (l.estado) h += '<div class="tarj"><div class="lab">Estado según el anuncio</div><p class="m0">' + esc(l.estado) + "</p></div>";
    if (p) {
      var cd = codo(p);
      h += '<div class="tarj"><div class="lab">La pala</div>' + seg("Forma", ["Redonda", "Lágrima", "Diamante"], p.f) + seg("Tacto", TACTOS, p.t) + seg("Balance", ["Bajo", "Medio", "Alto"], p.bn, p.bn ? "" : (p.b || "sin dato")) +
        '<div class="datos">' + dato("Gama (por su PVP)", gama(p)) + dato("PVP", p.p != null ? eur(p.p) : null) + dato("Codo y muñeca", cd && cd.t, cd && cd.c) + dato("Nota Padelful", p.s != null ? Math.round(p.s) + " / 100" : null) + "</div>" +
        '<a class="btn-prim" href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '">Ver ficha completa</a></div>';
    }
    $("#resultado").innerHTML = h;
    var s = $("#otraSel"); if (s) s.addEventListener("change", function () { ULT.elegida = s.value || null; ULT.tocada = true; pintaResultado(); });
  }

  /* ---------- Arranque ---------- */
  guardaCmp();
  var st = leeUrl();
  history.replaceState(st, "", url(st));
  pinta(st);
})();
