/* Pádel · edumr.es — catálogo, listas, ficha, analizador de anuncios y comparador.
   Datos: window.PALAS (padel/datos.js: Padelful, Padel Market y PadelPROShop). Nada se inventa: sin dato = «sin dato». */
(function () {
  "use strict";
  var D = window.PALAS || { list: [], listas: [] };
  var L = D.list || [];
  var LISTAS = D.listas || [];
  var BY = {};
  L.forEach(function (p) { BY[p.i] = p; });
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var eur = function (n) { return n == null ? "" : (Math.round(n) === n ? String(n) : n.toFixed(2).replace(".", ",")) + " €"; };
  var norm = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------- Avisos de bajada (en este navegador) ----------
     Sin cuentas ni correo: el aviso se guarda en el móvil y se comprueba al abrir la web
     con los precios de hoy. Para avisar sin abrir la web haría falta un canal (Telegram/correo). */
  function avisos() { return store.get("palas:avisos", {}); }
  function guardaAviso(id, objetivo) { var a = avisos(); a[id] = { o: objetivo, avisado: null }; store.set("palas:avisos", a); }
  function quitaAviso(id) { var a = avisos(); delete a[id]; store.set("palas:avisos", a); }
  function compruebaAvisos() {
    var a = avisos(), cambios = false, hits = [];
    Object.keys(a).forEach(function (id) {
      var pala = BY[id]; if (!pala || pala.h == null) return;
      var objetivo = a[id].o;
      if ((objetivo == null || pala.h <= objetivo) && a[id].avisado !== pala.h) {
        hits.push(pala); a[id].avisado = pala.h; cambios = true;
      }
    });
    if (cambios) store.set("palas:avisos", a);
    if (!hits.length) return;
    var banner = document.createElement("div");
    banner.className = "aviso-banner"; banner.setAttribute("role", "status");
    banner.innerHTML = "<b>Precio alcanzado</b>" + hits.map(function (pala) {
      return '<a href="/padel/?p=' + encodeURIComponent(pala.i) + '" data-ficha="' + esc(pala.i) + '">' + esc(pala.n) + ": " + eur(pala.h) + (pala.ht ? " en " + esc(pala.ht) : "") + "</a>";
    }).join("") + '<button type="button" aria-label="Cerrar aviso">×</button>';
    banner.querySelector("button").addEventListener("click", function () { banner.remove(); });
    document.body.appendChild(banner);
    if (window.Notification && Notification.permission === "granted") {
      hits.forEach(function (pala) { try { new Notification("Bajada de precio · Pádel", { body: pala.n + ": " + eur(pala.h) }); } catch (e) {} });
    }
  }
  function bloqueAviso(p) {
    var a = avisos()[p.i];
    if (a) return '<div class="aviso-b"><span>Aviso activo' + (a.o == null ? ": cuando tenga precio en tiendas" : " si baja de " + eur(a.o)) + '.</span><button type="button" data-aviso-quitar="' + esc(p.i) + '">Quitar</button></div>';
    if (p.h == null) return '<div class="aviso-b"><span>Sin precio hoy en las tiendas leídas.</span><button type="button" data-aviso="' + esc(p.i) + '">Avísame cuando tenga precio</button></div>';
    var sugerido = Math.max(1, Math.floor(p.h * 0.9));
    return '<div class="aviso-b"><label>Avísame si baja de <input type="number" inputmode="decimal" min="1" value="' + sugerido + '" data-aviso-precio="' + esc(p.i) + '"> €</label><button type="button" data-aviso="' + esc(p.i) + '">Activar aviso</button></div>';
  }

  /* ---------- Para revender (segunda mano) ----------
     No es comprar nueva para revenderla: nadie paga más que en tienda.
     El precio nuevo de hoy solo sirve de referencia para estimar la venta usada:
     venta estimada = 60 % del precio nuevo de hoy, redondeada a 5 €.
     Compra máxima = venta estimada − beneficio que quieres − gastos (envío y tasas).
     Solo entran palas con compra máxima de 35 a 80 €, nota 80+ y año 2024+. */
  var REV = store.get("palas:reventa", { ben: 50, gas: 8 });
  function reventa(p) {
    if (p.h == null) return null;
    var venta = Math.round(p.h * 0.6 / 5) * 5;
    var compra = venta - (+REV.ben || 0) - (+REV.gas || 0);
    return { venta: venta, compra: compra };
  }
  function paraRevender() {
    return L.map(function (p) { return { p: p, r: reventa(p) }; }).filter(function (x) {
      return x.r && x.r.compra >= 35 && x.r.compra <= 80 && (x.p.s || 0) >= 80 && (x.p.y || 0) >= 2024;
    }).sort(function (a, b) { return b.r.compra - a.r.compra || (b.p.s || 0) - (a.p.s || 0); }).slice(0, 20);
  }

  /* ---------- Iconos (dibujados a mano: cabeza, puente y mango) ---------- */
  var CAB = {
    "Redonda": "M20 2a18 18 0 0 1 18 18c0 9.5-6.5 17.6-14.6 24H16.6C8.5 37.6 2 29.5 2 20A18 18 0 0 1 20 2Z",
    "Lágrima": "M20 3c10.8 0 17 5.2 17 12.4 0 10-9.6 20.2-13.6 28.6h-6.8C12.6 35.6 3 25.4 3 15.4 3 8.2 9.2 3 20 3Z",
    "Diamante": "M20 2.5c5.4 0 9.8 1.2 12.8 3.6L37.5 18 23.5 44h-7L2.5 18 7.2 6.1C10.2 3.7 14.6 2.5 20 2.5Z",
    "Híbrida": "M20 2.5c8.4 0 14.9 5.4 15.6 13.6.6 10-5.4 18.4-11.8 24.4h-7.6C9.8 34.5 3.8 26.1 4.4 16.1 5.1 7.9 11.6 2.5 20 2.5Z"
  };
  function agujeros() {
    var h = "";
    [[14, 12], [20, 10], [26, 12], [12, 18], [18, 17], [22, 17], [28, 18], [15, 24], [20, 23], [25, 24], [20, 29]].forEach(function (c) { h += '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.25"/>'; });
    return h;
  }
  function icoForma(f, cls) {
    var d = CAB[f]; if (!d) return "";
    return '<svg class="ico-f ' + (cls || "") + '" viewBox="0 0 40 64" aria-hidden="true"><path class="cab" d="' + d + '"/><path class="puente" d="M16.2 40.5 20 34.6l3.8 5.9"/><rect class="mango" x="16.6" y="40.5" width="6.8" height="20.5" rx="2.4"/><g class="ag">' + agujeros() + "</g></svg>";
  }
  var SIL = '<span class="sil">' + icoForma("Lágrima") + "</span>";
  var I_MAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  var I_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var I_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var I_ATRAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  var I_IR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
  var I_EXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';
  var I_CMP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4" width="7" height="16" rx="2"/><rect x="13.5" y="4" width="7" height="16" rx="2"/></svg>';
  var I_OKC = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.3 2.8 2.7L16 9.6"/></svg>';
  var I_AV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 21 19.5H3Z"/><path d="M12 10v4.2M12 16.8v.2"/></svg>';
  var I_GRAF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19h16M5 15l4-4 3 3 7-7"/></svg>';
  var I_MED = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>';

  function img(p, size) {
    if (!p || !p.img) return null;
    if (p.img === 1) return "/api/palas/foto?i=" + encodeURIComponent(p.i) + "&s=" + (size >= 512 ? 512 : size >= 256 ? 256 : 128);
    return p.img;
  }
  function foto(p, size, cls) {
    var u = img(p, size);
    return u ? '<img' + (cls ? ' class="' + cls + '"' : "") + ' src="' + esc(u) + '" alt="' + esc(p.n) + '"' + (size >= 512 ? "" : ' loading="lazy"') + ' decoding="async">' : SIL;
  }
  document.addEventListener("error", function (e) {
    var t = e.target;
    if (t && t.tagName === "IMG" && !t.dataset.f && t.id !== "prev") {
      t.dataset.f = 1;
      if (t.closest(".gal-pista")) { var sl = t.closest(".gal-foto"); if (sl) sl.remove(); return; }
      var s = document.createElement("span"); s.innerHTML = SIL; t.replaceWith(s.firstChild);
    }
  }, true);
  // La CSP del sitio no permite atributos style: los anchos se ponen desde JS
  function anchos(root) { (root || document).querySelectorAll("[data-w]").forEach(function (b) { b.style.width = Math.max(0, Math.min(100, +b.dataset.w)) + "%"; }); }

  /* ---------- Cómo juega: cada nota comparada con todo el catálogo ---------- */
  var ATR = ["Potencia", "Control", "Salida de bola", "Manejo", "Punto dulce"];
  var ORDEN = ATR.map(function (_, i) { return L.map(function (p) { return p.r && p.r[i]; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; }); });
  var ORDEN_S = L.map(function (p) { return p.s; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
  function pct(arr, v) { if (v == null || !arr.length) return null; var n = 0; while (n < arr.length && arr[n] < v) n++; return n / arr.length; }
  var NIV = ["Muy baja", "Baja", "Media", "Alta", "Muy alta"];
  function nivel(q) { return q == null ? null : q >= 0.8 ? 4 : q >= 0.6 ? 3 : q >= 0.4 ? 2 : q >= 0.2 ? 1 : 0; }
  function valoracion(p) {
    var q = pct(ORDEN_S, p.s); if (q == null) return null;
    if (q >= 0.9) return { t: "Excelente", d: "entre el 10 % mejor valorado", c: "top" };
    if (q >= 0.75) return { t: "Muy buena", d: "entre el 25 % mejor valorado", c: "bien" };
    if (q >= 0.4) return { t: "Buena", d: "en la media", c: "" };
    return { t: "Normal", d: "por debajo de la media", c: "" };
  }

  /* ---------- Codo y muñeca: qué tiene la pala que carga o cuida el brazo ---------- */
  function codo(p) {
    var f = [], malos = 0, buenos = 0;
    if (p.f) {
      if (p.f === "Diamante") { f.push({ c: "av", t: "Forma de diamante", d: "punto dulce arriba y pequeño: los golpes descentrados vibran más" }); malos++; }
      else if (p.f === "Redonda") { f.push({ c: "ok", t: "Forma redonda", d: "punto dulce grande y centrado: perdona los fallos" }); buenos++; }
      else { f.push({ c: "md", t: "Forma de " + p.f.toLowerCase(), d: "punto dulce algo alto, intermedio" }); }
    }
    if (p.t) {
      if (/Duro/.test(p.t)) { f.push({ c: "av", t: "Tacto " + p.t.toLowerCase(), d: "goma dura: transmite más vibración al brazo" }); malos++; }
      else if (/Blando/.test(p.t)) { f.push({ c: "ok", t: "Tacto " + p.t.toLowerCase(), d: "goma blanda: absorbe la vibración" }); buenos++; }
      else f.push({ c: "md", t: "Tacto medio", d: "ni absorbe ni castiga especialmente" });
    }
    if (p.bn) {
      var hab = p.bh ? " (lo habitual en su forma)" : "";
      if (p.bn === "Alto") { f.push({ c: "av", t: "Balance alto" + hab, d: "peso en la cabeza: más palanca sobre codo y muñeca" }); malos++; }
      else if (p.bn === "Bajo") { f.push({ c: "ok", t: "Balance bajo" + hab, d: "peso cerca del mango: menos carga" }); buenos++; }
      else f.push({ c: "md", t: "Balance medio" + hab, d: "carga intermedia" });
    }
    var g = parseInt(String(p.w || "").match(/\d{3}/), 10), gM = parseInt((String(p.w || "").match(/\d{3}/g) || [])[1], 10) || g;
    if (g) {
      if (gM > 375) { f.push({ c: "av", t: "Pesada (" + p.w + ")", d: "más inercia en cada golpe" }); malos++; }
      else if (gM < 350) { f.push({ c: "md", t: "Ligera (" + p.w + ")", d: "fácil de mover, pero absorbe menos el impacto" }); }
      else f.push({ c: "ok", t: "Peso normal (" + p.w + ")", d: "ni ligera ni pesada" });
    }
    if (!f.length) return null;
    var tit = malos >= 2 ? { t: "Exigente con el brazo", c: "mal" } : buenos >= 2 && malos === 0 ? { t: "Amable con el brazo", c: "ok" } : { t: "Carga media para el brazo", c: "md" };
    var bien = f.filter(function (x) { return x.c === "ok"; }).map(function (x) { return x.t.split(" (")[0].toLowerCase(); });
    var mal = f.filter(function (x) { return x.c === "av"; }).map(function (x) { return x.t.split(" (")[0].toLowerCase(); });
    var y = function (a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " y " + a[a.length - 1] : a[0]; };
    tit.por = tit.c === "mal" ? "Le pesa " + y(mal) + (bien.length ? ", aunque ayuda " + y(bien) : "") + "." :
      tit.c === "ok" ? "Le ayuda " + y(bien) + ", y nada le juega en contra." :
      (mal.length && bien.length ? "Se compensan: " + y(mal) + " carga" + (mal.length > 1 ? "n" : "") + " y " + y(bien) + " cuida" + (bien.length > 1 ? "n" : "") + "." :
       mal.length ? "Solo " + y(mal) + " carga" + (mal.length > 1 ? "n" : "") + " el brazo; el resto es intermedio." :
       bien.length ? "Solo " + y(bien) + " cuida" + (bien.length > 1 ? "n" : "") + " el brazo; el resto es intermedio." : "Nada destaca ni a favor ni en contra.");
    return { tit: tit, f: f };
  }
  function veredictoPrecio(pide, p) {
    if (!pide || !p || p.h == null) return null;
    var r = pide / p.h;
    return { r: r, nivel: r <= 0.75 ? 0 : r <= 1 ? 1 : 2, pct: Math.round((1 - r) * 100) };
  }
  // Texto para buscar en tiendas, Vinted y Wallapop: marca + modelo base (sin año, jugador, «by …» ni símbolos),
  // p. ej. «Nox AT10 Genius Ultra Light». Con el nombre largo las búsquedas salían vacías.
  function busqueda(p) {
    var mo = String(p.mo || p.n || "");
    if (p.j) mo = mo.split(p.j).join(" ");
    mo = mo.replace(/\b(Ale Gal[aá]n|Agust[ií]n Tapia)\b/g, " ");
    var y = mo.match(/\b20\d\d\b/); if (y && y.index > 0) mo = mo.slice(0, y.index);
    mo = mo.replace(/\bby\b.*$/i, "").replace(/[^0-9A-Za-zÀ-ÿ.]+/g, " ").replace(/\s+/g, " ").trim();
    var m = String(p.m || "");
    if (mo.toLowerCase().indexOf(m.toLowerCase()) === 0) m = "";
    return (m + " " + mo).replace(/\s+/g, " ").trim();
  }
  var TIENDAS_ES = [
    ["Padel Nuestro", "https://www.padelnuestro.com/catalogsearch/result/?q="],
    ["PadelPROShop", "https://padelproshop.com/search?q="],
    ["Padel Market", "https://padelmarket.com/search?q="],
    ["Zona de Padel", "https://www.zonadepadel.es/buscar?search_query="],
    ["Decathlon", "https://www.decathlon.es/es/search?Ntt="]
  ];

  /* ---------- Precio de hoy en las tiendas ----------
     datos.js lleva el precio del día en que se montó el catálogo. Cada mañana el servidor lee Padel Market y
     PadelPROShop (/api/palas/hoy): se pone ese precio, se añade la tienda si ahora la vende y se quita si se ha agotado.
     Si falla, se usa la última copia buena guardada en el móvil y, si no hay, la del catálogo. */
  var MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var HOY_D = null, HOY_L = [];
  function aplicaHoy(h) {
    if (!h || !h.t || !h.d || h.d < (D.act || "")) return false;
    var x = h.d.split("-"), fecha = +x[2] + " " + MESES[+x[1] - 1], leidas = h.leidas || [];
    L.forEach(function (p) {
      var hoy = h.t[p.i];
      if (!hoy && !(p.ti && p.ti.length)) return;
      var ti = (p.ti || []).filter(function (o) { return !(leidas.indexOf(o.t) >= 0 && !(hoy && hoy[o.t])); }); // ya no la tienen
      Object.keys(hoy || {}).forEach(function (t) {
        var v = hoy[t], o = ti.filter(function (y) { return y.t === t; })[0];
        if (v[0] == null) { ti = ti.filter(function (y) { return y.t !== t; }); return; } // agotada
        if (o) { o.p = v[0]; o.u = v[1] || o.u; } else ti.push({ t: t, p: v[0], u: v[1] });
      });
      ti.sort(function (a, b) { return (a.p == null ? 1e9 : a.p) - (b.p == null ? 1e9 : b.p); });
      p.ti = ti;
      var conp = ti.filter(function (o) { return o.p != null; });
      if (conp.length) { p.h = conp[0].p; p.ht = conp[0].t; p.hn = conp.length; p.hf = fecha; }
      else { p.h = null; p.ht = null; p.hn = 0; p.hf = null; }
    });
    HOY_D = h.d; HOY_L = leidas.map(function (t) { return t.toLowerCase(); });
    return true;
  }
  aplicaHoy(store.get("palas:hoy", null));
  function refrescaPrecios() {
    document.querySelectorAll("#rejilla .pc a[data-ficha], .ranking a[data-ficha]").forEach(function (a) {
      var p = BY[a.dataset.ficha], s = a.querySelector(".pc-p");
      if (p && s) s.innerHTML = precioCorto(p);
    });
    var st = history.state || {};
    if (st.p && !$("#v-ficha").hidden && BY[st.p]) {
      var b = $(".precio-b"), s2 = $(".segunda"), tmp = document.createElement("div");
      tmp.innerHTML = bloquePrecio(BY[st.p]);
      if (b && tmp.children[0]) b.replaceWith(tmp.children[0]);
      if (s2 && tmp.children[0]) s2.replaceWith(tmp.children[0]);
    }
    if (st.v === "comparar" && !$("#v-comparar").hidden) pintaComparar();
    if ((st.l === "reventa" || st.l === "chollos-reales") && !$("#v-lista").hidden) pintaLista("reventa");
    if (!$("#v-catalogo").hidden && pintado) pintaListas();
    compruebaAvisos();
  }
  function cargaHoy() {
    fetch("/api/palas/hoy").then(function (r) { return r.ok ? r.json() : null; }).then(function (h) {
      if (!h || !h.ok || h.d === HOY_D) return;
      if (aplicaHoy(h)) { store.set("palas:hoy", { d: h.d, t: h.t, leidas: h.leidas }); refrescaPrecios(); }
    }).catch(function () {});
  }

  /* ---------- Estado ---------- */
  // Lo elegido para comparar dura 30 minutos (Edu no quiere encontrarse la comparación de ayer)
  var cmp = (function () {
    var g = store.get("palas:cmp2", null);
    if (!g || !g.t || Date.now() - g.t > 30 * 60 * 1000) return [];
    return (g.ids || []).filter(function (id) { return BY[id]; }).slice(0, 4);
  })();
  try { localStorage.removeItem("palas:cmp"); } catch (e) {}
  var F = { forma: [], tacto: [], anio: [], precio: false };
  var Q = "", ORD = "destacadas", MOSTRAR = 24, scrollCat = 0;
  function guardaCmp() {
    store.set("palas:cmp2", { ids: cmp, t: Date.now() });
    if (history.state && history.state.v === "comparar") history.replaceState(history.state, "", url(history.state)); // el enlace se puede compartir
    var c = $("#cmpCnt"); c.textContent = cmp.length; c.hidden = !cmp.length;
    pintaBarra();
  }
  function toggleCmp(id) {
    var i = cmp.indexOf(id);
    if (i >= 0) cmp.splice(i, 1); else { if (cmp.length >= 4) cmp.shift(); cmp.push(id); }
    guardaCmp();
    return cmp.indexOf(id) >= 0;
  }
  // Barra fija abajo: qué llevas elegido para comparar y el botón para verlo
  function pintaBarra() {
    var b = $("#barraCmp"); if (!b) return;
    var enCmp = history.state && history.state.v === "comparar";
    if (!cmp.length || enCmp) { b.hidden = true; document.body.classList.remove("con-barra"); return; }
    b.hidden = false; document.body.classList.add("con-barra");
    b.innerHTML = '<div class="bc-fotos">' + cmp.map(function (id) { return '<span class="bc-f">' + foto(BY[id], 128) + "</span>"; }).join("") + "</div>" +
      '<div class="bc-t"><b>' + cmp.length + (cmp.length === 1 ? " pala" : " palas") + "</b><span>" + (cmp.length < 2 ? "Elige otra para comparar" : "Listas para comparar") + "</span></div>" +
      '<a class="bc-btn' + (cmp.length < 2 ? " off" : "") + '" href="/padel/?v=comparar" data-go="comparar">Comparar' + I_IR + "</a>";
  }

  /* ---------- Navegación sin recargas ---------- */
  function url(st) {
    if (st.p) return "/padel/?p=" + encodeURIComponent(st.p);
    if (st.l) return "/padel/?l=" + encodeURIComponent(st.l);
    if (st.v === "analizar") return "/padel/?v=analizar";
    if (st.v === "comparar") return "/padel/?v=comparar" + (cmp.length ? "&c=" + cmp.map(encodeURIComponent).join(",") : "");
    return "/padel/";
  }
  function leeUrl() {
    var u = new URLSearchParams(location.search);
    if (u.get("c")) { var ids = u.get("c").split(",").filter(function (x) { return BY[x]; }); if (ids.length) { cmp = ids.slice(0, 4); store.set("palas:cmp2", { ids: cmp, t: Date.now() }); } }
    if (u.get("p") && BY[u.get("p")]) return { p: u.get("p") };
    if (u.get("l") && (u.get("l") === "elegir" || u.get("l") === "mapa" || u.get("l") === "reventa" || u.get("l") === "chollos-reales" || LISTAS.some(function (l) { return l.id === u.get("l"); }))) return { l: u.get("l") };
    var v = u.get("v");
    return { v: v === "analizar" || v === "comparar" ? v : "catalogo" };
  }
  function ir(st, reemplazar) {
    if (!$("#v-catalogo").hidden) scrollCat = window.scrollY;
    history[reemplazar ? "replaceState" : "pushState"](st, "", url(st));
    pinta(st);
  }
  function pinta(st) {
    var v = st.p ? "ficha" : st.l ? "lista" : st.v;
    ["catalogo", "ficha", "lista", "analizar", "comparar"].forEach(function (k) { $("#v-" + k).hidden = k !== v; });
    document.querySelectorAll(".tab").forEach(function (t) { t.classList.toggle("on", t.dataset.go === (v === "ficha" || v === "lista" ? "catalogo" : v)); });
    if (v === "catalogo") { pintaCatalogo(); window.scrollTo(0, scrollCat); }
    else window.scrollTo(0, 0);
    if (v === "ficha") pintaFicha(BY[st.p]);
    if (v === "lista") pintaLista(st.l);
    if (v === "comparar") pintaComparar();
    pintaBarra();
    var lt = st.l && st.l !== "elegir" && st.l !== "mapa" ? LISTAS.filter(function (l) { return l.id === st.l; })[0] : null;
    document.title = (v === "ficha" ? BY[st.p].n + " · " : v === "lista" ? (lt ? lt.t : (st.l === "reventa" || st.l === "chollos-reales") ? "Para revender" : st.l === "mapa" ? "Mapa de palas" : "Encuentra tu pala") + " · " : v === "analizar" ? "Analizar anuncio · " : v === "comparar" ? "Comparar · " : "") + "Pádel · edumr.es";
  }
  window.addEventListener("popstate", function (e) { pinta(e.state || leeUrl()); });
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-go]");
    if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); if (a.classList.contains("off")) return; ir({ v: a.dataset.go }); return; }
    var f = e.target.closest("[data-ficha]");
    if (f && !e.metaKey && !e.ctrlKey) { e.preventDefault(); ir({ p: f.dataset.ficha }); return; }
    var li = e.target.closest("[data-lista]");
    if (li && !e.metaKey && !e.ctrlKey) { e.preventDefault(); ir({ l: li.dataset.lista }); return; }
    var rs = e.target.closest("[data-resp]");
    if (rs) { e.preventDefault(); var kv = rs.dataset.resp.split(":"); GUIA[kv[0]] = kv[1]; store.set("palas:guia2", GUIA); pintaElegir(); var nx = document.querySelector(".pg:not(.hecha)"); if (nx) nx.scrollIntoView({ behavior: "smooth", block: "center" }); else { var r = $("#guiaRes"); if (r) r.scrollIntoView({ behavior: "smooth", block: "start" }); } return; }
    if (e.target.closest("[data-vaciar]")) { e.preventDefault(); cmp = []; guardaCmp(); pintaComparar(); return; }
    if (e.target.closest("[data-guia-reset]")) { e.preventDefault(); GUIA = {}; store.set("palas:guia2", GUIA); pintaElegir(); window.scrollTo(0, 0); return; }
    var ed = e.target.closest("[data-editar]");
    if (ed) { e.preventDefault(); delete GUIA[ed.dataset.editar]; store.set("palas:guia2", GUIA); pintaElegir(); var pp = $(".pg-paso"); if (pp) pp.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    var md = e.target.closest("[data-mapa-p]");
    if (md) { e.preventDefault(); MAPA_P = +md.dataset.mapaP; MAPA_SEL = null; pintaMapa(); return; }
    var mp = e.target.closest("[data-mp]");
    if (mp) { e.preventDefault(); MAPA_SEL = mp.dataset.mp; pintaMapaSel(); return; }
    var dc = e.target.closest("[data-duo]");
    if (dc) { e.preventDefault(); cmp = dc.dataset.duo.split(","); guardaCmp(); pintaComparar(); window.scrollTo(0, 0); return; }
    var av = e.target.closest("[data-aviso]");
    if (av) {
      e.preventDefault();
      var palaAv = BY[av.dataset.aviso], inp = document.querySelector('[data-aviso-precio="' + av.dataset.aviso + '"]');
      guardaAviso(av.dataset.aviso, palaAv && palaAv.h == null ? null : (inp ? +inp.value || null : null));
      if (window.Notification && Notification.permission === "default") Notification.requestPermission();
      if (palaAv) pintaFicha(palaAv);
      return;
    }
    var avq = e.target.closest("[data-aviso-quitar]");
    if (avq) { e.preventDefault(); quitaAviso(avq.dataset.avisoQuitar); if (BY[avq.dataset.avisoQuitar]) pintaFicha(BY[avq.dataset.avisoQuitar]); return; }
    var fp = e.target.closest("[data-solo-precio]");
    if (fp) { e.preventDefault(); F.precio = !F.precio; MOSTRAR = 24; pintaRejilla(); return; }
    var c = e.target.closest("[data-cmp]");
    if (c) {
      e.preventDefault();
      var on = toggleCmp(c.dataset.cmp);
      document.querySelectorAll('[data-cmp="' + c.dataset.cmp + '"]').forEach(function (b) {
        b.setAttribute("aria-pressed", on);
        if (b.classList.contains("btn-sec")) b.innerHTML = (on ? I_OK + "En comparar" : I_CMP + "Comparar");
        else if (b.classList.contains("add")) b.innerHTML = on ? I_OK : I_MAS;
      });
      if (!$("#v-comparar").hidden) pintaComparar();
    }
  });

  document.addEventListener("change", function (e) {
    var b = e.target.closest("[data-rev-ben]"), g = e.target.closest("[data-rev-gas]");
    if (!b && !g) return;
    if (b) REV.ben = Math.max(0, +b.value || 0);
    if (g) REV.gas = Math.max(0, +g.value || 0);
    store.set("palas:reventa", REV); pintaLista("reventa");
  });

  /* ---------- Catálogo ---------- */
  function pintaListas() {
    var h = '<a class="guia" href="' + url({ l: "elegir" }) + '" data-lista="elegir"><span class="guia-t"><b>Encuentra tu pala</b><span>' + PREG.length + ' preguntas rápidas y te digo qué palas te encajan</span></span><span class="guia-btn">Empezar' + I_IR + "</span></a>";
    h += '<a class="mapa-bt" href="' + url({ l: "mapa" }) + '" data-lista="mapa"><span class="mapa-mini" aria-hidden="true">' + miniMapa() + '</span><span class="mapa-bt-t"><b>Mapa de palas</b><span>Control contra potencia, de un vistazo</span></span>' + I_IR + "</a>";
    var ch = paraRevender();
    if (ch.length) h += '<a class="bd bd-chollos" href="' + url({ l: "reventa" }) + '" data-lista="reventa"><span class="bd-f">' + foto(ch[0].p, 256) + '</span><span class="bd-t"><b>Para revender</b><span>Usada máx. 80 € y gana ' + eur(+REV.ben || 0) + '</span></span></a>';
    h += '<div class="baldosas">' + LISTAS.map(function (l, k) {
      var it = l.items[0], p = it.i && BY[it.i];
      var im = p ? foto(p, 256) : it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy">' : SIL;
      return '<a class="bd' + (k === 0 ? " bd-1" : "") + '" href="' + url({ l: l.id }) + '" data-lista="' + l.id + '"><span class="bd-f">' + im + '</span><span class="bd-t"><b>' + esc(l.t) + "</b><span>Top 10</span></span></a>";
    }).join("") + "</div>";
    $("#listas").innerHTML = h;
  }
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
      destacadas: function (a, b) { return (b.h != null) - (a.h != null) || (b.ve ? 1 : 0) - (a.ve ? 1 : 0) || n(b.y) - n(a.y) || n(b.s) - n(a.s); },
      vendidas: function (a, b) { return (b.ve ? 1 : 0) - (a.ve ? 1 : 0) || (b.h != null) - (a.h != null) || n(b.y) - n(a.y); },
      nuevas: function (a, b) { return n(b.y) - n(a.y) || n(b.s) - n(a.s); },
      nota: function (a, b) { return n(b.s) - n(a.s); },
      potencia: function (a, b) { return n(b.r && b.r[0]) - n(a.r && a.r[0]); },
      control: function (a, b) { return n(b.r && b.r[1]) - n(a.r && a.r[1]); },
      barata: function (a, b) { return (a.h == null ? 1e9 : a.h) - (b.h == null ? 1e9 : b.h); },
      rebaja: function (a, b) { var ra = a.h && a.p ? a.h / a.p : 9, rb = b.h && b.p ? b.h / b.p : 9; return ra - rb; }
    }[ORD];
    return r.sort(cmpf);
  }
  function precioCorto(p) {
    if (p.h != null) return "<b>" + eur(p.h) + "</b>" + (p.p && p.p > p.h ? "<s>" + eur(p.p) + "</s>" : "");
    if (p.p != null) return "<b>" + eur(p.p) + '</b><span class="sd">de salida</span>';
    return '<span class="sd">Sin precio hoy · ver tiendas</span>';
  }
  function btnCmp(p) {
    var on = cmp.indexOf(p.i) >= 0;
    return '<button type="button" class="add" data-cmp="' + esc(p.i) + '" aria-pressed="' + on + '" aria-label="' + (on ? "Quitar de comparar: " : "Comparar ") + esc(p.n) + '" title="Comparar">' + (on ? I_OK : I_MAS) + "</button>";
  }
  function tarjeta(p) {
    return '<article class="pc"><a href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '">' +
      '<div class="foto">' + foto(p, 256) + (p.ve ? '<span class="sello">' + esc(p.ve.replace(/ en PadelPROShop$/, " en ventas")) + "</span>" : "") + "</div>" +
      '<div class="pc-txt"><span class="pc-m">' + esc(p.m || "") + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + "</span>" +
      '<span class="pc-p">' + precioCorto(p) + "</span></div></a>" + btnCmp(p) + "</article>";
  }
  function pintaRejilla() {
    var r = filtra();
    $("#listas").classList.toggle("oculta", !!norm(Q)); // buscando: los resultados justo debajo del buscador
    $("#resN").innerHTML = r.length + (r.length === 1 ? " pala" : " palas") + ' <button type="button" class="chip chip-mini' + (F.precio ? " on" : "") + '" data-solo-precio aria-pressed="' + F.precio + '">Solo con precio</button>';
    $("#rejilla").innerHTML = r.length ? r.slice(0, MOSTRAR).map(tarjeta).join("") : '<p class="vacio">Ninguna pala con esos filtros.</p>';
    $("#mas").hidden = r.length <= MOSTRAR;
  }
  var pintado = false;
  function pintaCatalogo() { if (!pintado) { pintaListas(); pintado = true; } pintaRejilla(); }
  var tq;
  $("#q").addEventListener("input", function (e) { clearTimeout(tq); tq = setTimeout(function () { Q = e.target.value; MOSTRAR = 24; pintaRejilla(); }, 120); });
  $("#orden").addEventListener("change", function (e) { ORD = e.target.value; MOSTRAR = 24; pintaRejilla(); });
  $("#mas").addEventListener("click", function () { MOSTRAR += 24; pintaRejilla(); });

  /* ---------- Listas ---------- */
  var BK = function (t) { return '<button type="button" class="bk" data-go="catalogo"><i>' + I_ATRAS + "</i>" + (t || "Catálogo") + "</button>"; };
  function chipsPala(p) {
    return [p.f, p.t ? "Tacto " + p.t.toLowerCase() : null, p.bn ? "Balance " + p.bn.toLowerCase() : null].filter(Boolean).map(function (x) { return '<span class="mc">' + esc(x) + "</span>"; }).join("");
  }
  function pintaLista(id) {
    if (id === "elegir") return pintaElegir();
    if (id === "mapa") return pintaMapa();
    if (id === "reventa" || id === "chollos-reales") {
      var ch = paraRevender();
      var hh = BK() + '<h1 class="h-vista">Para revender</h1><p class="sub">Palas para buscar de <b>segunda mano</b>: a qué precio máximo comprarlas usadas para venderlas ganando lo que pongas abajo, ya restados envío y tasas. La venta se estima en el 60 % del precio nuevo de hoy; si está golpeada o fisurada, no vale.</p>';
      hh += '<div class="aviso-b"><label>Quiero ganar <input type="number" inputmode="numeric" min="0" value="' + esc(REV.ben) + '" data-rev-ben> €</label><label>Gastos <input type="number" inputmode="numeric" min="0" value="' + esc(REV.gas) + '" data-rev-gas> €</label></div>';
      hh += ch.length ? '<ol class="ranking">' + ch.map(function (x, k) {
        var p = x.p;
        return '<li><a class="rk" href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '"><span class="rk-n">' + (k + 1) + '</span><span class="rk-f">' + foto(p, 256) + '</span><span class="rk-t"><span class="pc-m">' + esc(p.m) + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + '</span><span class="rk-nota">Usada máx. ' + eur(x.r.compra) + ' → véndela ' + eur(x.r.venta) + '</span><span class="pc-p"><b>+' + eur(+REV.ben || 0) + '</b><span class="sd">tras gastos · nueva ' + eur(p.h) + '</span></span></span></a>' + btnCmp(p).replace('class="add"', 'class="add add-rk"') + "</li>";
      }).join("") + "</ol>" : '<p class="vacio">Con ese beneficio ninguna pala entra en 80 € de compra máxima. Baja el beneficio o sube el tope en tu cabeza, no en la web.</p>';
      $("#v-lista").innerHTML = hh; return;
    }
    var l = LISTAS.filter(function (x) { return x.id === id; })[0];
    var h = BK() + '<h1 class="h-vista">' + esc(l.t) + '</h1><p class="sub">' + esc(l.c) + '</p><ol class="ranking">';
    l.items.forEach(function (it, k) {
      var p = it.i && BY[it.i];
      if (p) {
        h += '<li><a class="rk" href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '"><span class="rk-n">' + (k + 1) + '</span><span class="rk-f">' + foto(p, 256) + '</span><span class="rk-t"><span class="pc-m">' + esc(p.m) + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + '</span><span class="rk-c">' + chipsPala(p) + "</span>" +
          (it.nota ? '<span class="rk-nota">' + esc(it.nota) + "</span>" : "") + '<span class="pc-p">' + precioCorto(p) + "</span></span></a>" +
          btnCmp(p).replace('class="add"', 'class="add add-rk"') + "</li>";
      } else {
        h += '<li><' + (it.u ? 'a class="rk" href="' + esc(it.u) + '" target="_blank" rel="noopener"' : 'div class="rk"') + '><span class="rk-n">' + (k + 1) + '</span><span class="rk-f">' + (it.img ? '<img src="' + esc(it.img) + '" alt="" loading="lazy">' : SIL) + '</span><span class="rk-t"><span class="pc-n">' + esc(it.n) + "</span>" +
          (it.nota ? '<span class="rk-nota">' + esc(it.nota) + "</span>" : "") + '<span class="pc-p">' + (it.p ? "<b>" + eur(it.p) + "</b>" : "") + '<span class="sd">' + (it.u ? "Ver en " + esc(it.t) : "Aún no está en el catálogo") + "</span></span></span></" + (it.u ? "a" : "div") + "></li>";
      }
    });
    h += '</ol><p class="fuentes">Fuente: ' + l.src.map(function (s) { return '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(s.n) + "</a>"; }).join(" · ") + "</p>";
    $("#v-lista").innerHTML = h;
  }
  var GUIA = store.get("palas:guia2", {});
  var MARCAS = (function () {
    var c = {}; L.forEach(function (p) { if (p.h != null && (p.y || 0) >= 2025) c[p.m] = (c[p.m] || 0) + 1; });
    return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).slice(0, 8);
  })();
  var PREG = [
    { k: "nivel", t: "¿Qué nivel tienes?", o: [["ini", "Empiezo", "Menos de un año o de vez en cuando"], ["med", "Intermedio", "Juego partidos con soltura"], ["alt", "Avanzado", "Torneos o nivel alto"]] },
    { k: "frec", t: "¿Cuántas veces juegas a la semana?", o: [["1", "Una o menos", ""], ["2", "Dos o tres", ""], ["4", "Cuatro o más", ""]] },
    { k: "lado", t: "¿En qué lado juegas?", o: [["der", "Derecha", "Drive: más defensa y colocación"], ["rev", "Revés", "Izquierda: más remate"], ["ambos", "En los dos", ""]] },
    { k: "estilo", t: "¿Cómo te gusta ganar el punto?", o: [["con", "Colocando la bola", "Control, paciencia"], ["equ", "Un poco de todo", "Equilibrio"], ["pot", "Rematando fuerte", "Potencia en la red"]] },
    { k: "golpe", t: "¿Qué golpe usas más?", o: [["rem", "Remate", "Por 3 o por 4"], ["vol", "Volea", "Rápido en la red"], ["ban", "Bandeja y víbora", "Para mantener la red"], ["def", "Defensa", "Globos y salidas de pared"]] },
    { k: "falta", t: "¿Qué echas de menos en tu pala?", o: [["pot", "Más pegada", ""], ["con", "Más control", ""], ["sal", "Que la bola salga sola", ""], ["man", "Que sea más manejable", ""], ["bra", "Que no me duela el brazo", ""], ["nada", "No tengo pala", ""]] },
    { k: "brazo", t: "¿Te molesta el codo o la muñeca?", o: [["si", "Sí, a veces", "Solo palas que lo cuiden"], ["no", "No", ""]] },
    { k: "peso", t: "¿Qué peso prefieres?", o: [["lig", "Ligera", "Menos de 360 g: fácil de mover"], ["nor", "Normal", "Entre 360 y 375 g"], ["da", "Me da igual", ""]] },
    { k: "tacto", t: "¿Cómo te gusta el golpe?", o: [["bla", "Blando", "Cómodo, la bola sale sola"], ["med", "Intermedio", ""], ["dur", "Duro", "Seco, más pegada si golpeas fuerte"], ["nose", "No lo sé", ""]] },
    { k: "pista", t: "¿Dónde juegas más?", o: [["int", "Pista cubierta", ""], ["frio", "Fuera, con frío", "La bola sale más lenta"], ["calor", "Fuera, con calor", "La bola corre más"]] },
    { k: "precio", t: "¿Cuánto quieres gastar como mucho?", o: [["100", "100 €", ""], ["150", "150 €", ""], ["200", "200 €", ""], ["300", "300 €", ""], ["9999", "Me da igual", ""]] },
    { k: "anio", t: "¿Te vale un modelo de años anteriores?", o: [["si", "Sí", "Suelen estar mucho más baratas"], ["no", "Solo de este año o el anterior", ""]] },
    { k: "marca", t: "¿Alguna marca favorita?", o: [["todas", "Me da igual", ""]].concat(MARCAS.map(function (m) { return [m, m, ""]; })) }
  ];

  function gramos(p) { var g = (String(p.w || "").match(/\d{3}/g) || []).map(Number); return g.length ? { min: g[0], max: g[g.length - 1] } : null; }
  // Puntúa las palas a la venta hoy con las respuestas. Si ninguna cumple todo, afloja primero el tacto y luego el peso.
  function recomendar(g) {
    var flojo = [];
    function pasa(p, sinTacto, sinPeso) {
      if (p.h == null || p.h > +g.precio || !p.r || !p.f) return false;
      if ((p.y || 0) < (g.anio === "no" ? 2026 : 2023)) return false;
      if (g.marca && g.marca !== "todas" && p.m !== g.marca) return false;
      var c = codo(p);
      if (g.brazo === "si" && c && c.tit.c === "mal") return false;
      if (!sinPeso && g.peso !== "da") { var w = gramos(p); if (!w) return false; if (g.peso === "lig" && w.min >= 360) return false; if (g.peso === "nor" && (w.min < 355 || w.max > 380)) return false; }
      if (!sinTacto && g.tacto !== "nose") { var t = p.t || ""; if (g.tacto === "bla" && !/Blando/.test(t)) return false; if (g.tacto === "dur" && !/Duro/.test(t)) return false; if (g.tacto === "med" && t !== "Medio") return false; }
      return true;
    }
    var base = L.filter(function (p) { return pasa(p); });
    if (!base.length) { base = L.filter(function (p) { return pasa(p, true); }); if (base.length) flojo.push("el tacto"); }
    if (!base.length) { base = L.filter(function (p) { return pasa(p, true, true); }); if (base.length) flojo.push("el tacto", "el peso"); }
    var est = g.estilo, niv = g.nivel;
    var pesoPot = (est === "pot" ? 40 : est === "equ" ? 25 : 8) + (g.lado === "rev" ? 12 : g.lado === "der" ? -6 : 0) + (g.golpe === "rem" ? 10 : 0) + (g.falta === "pot" ? 15 : 0);
    var pesoCon = (est === "con" ? 40 : est === "equ" ? 25 : 10) + (g.lado === "der" ? 12 : 0) + (g.golpe === "ban" ? 10 : 0) + (g.falta === "con" ? 15 : 0) + (g.pista === "calor" ? 8 : 0);
    var pesoSal = (g.golpe === "def" ? 18 : 0) + (g.falta === "sal" ? 18 : 0) + (g.pista === "frio" ? 12 : 0) + (g.frec === "1" ? 12 : 0);
    var pesoMan = 8 + (g.golpe === "vol" ? 18 : 0) + (g.falta === "man" ? 18 : 0);
    var r = base.map(function (p) {
      var c = codo(p), sc = 0, por = [];
      var q = function (i) { return pct(ORDEN[i], p.r[i]) || 0; };
      if (niv === "ini") sc += p.f === "Redonda" ? 25 : p.f === "Lágrima" ? 12 : -25;
      else if (niv === "med") sc += p.f === "Lágrima" ? 15 : p.f === "Redonda" ? 8 : 4;
      else sc += p.f === "Diamante" ? (est === "con" ? 0 : 14) : p.f === "Lágrima" ? 10 : (est === "con" ? 10 : 0);
      sc += q(0) * pesoPot + q(1) * pesoCon + q(4) * (niv === "ini" ? 30 : 10) + (g.frec === "1" ? q(4) * 10 : 0) + q(3) * pesoMan + q(2) * pesoSal;
      if (g.frec === "4") sc += p.ga === "Alta" ? 12 : p.ga === "Media" ? 6 : -6;
      if (g.falta === "bra" && c) sc += c.tit.c === "ok" ? 12 : c.tit.c === "mal" ? -12 : 0;
      if (g.pista === "frio" && /Blando/.test(p.t || "")) sc += 6;
      sc += (pct(ORDEN_S, p.s) || 0) * 20;
      if (g.brazo === "si" && c && c.tit.c === "ok") sc += 15;
      if (p.ve) sc += 6;
      por.push(p.f + (p.f === "Redonda" ? ": perdona los fallos" : p.f === "Diamante" ? ": más pegada" : ": equilibrio"));
      if (q(1) >= 0.7 && pesoCon >= 25) por.push("Mucho control");
      if (q(0) >= 0.7 && pesoPot >= 25) por.push("Mucha potencia");
      if (q(4) >= 0.7 && niv === "ini") por.push("Punto dulce grande");
      if (q(2) >= 0.7 && pesoSal >= 18) por.push("La bola sale sola");
      if (q(3) >= 0.7 && pesoMan >= 26) por.push("Muy manejable");
      if (g.frec === "4" && p.ga === "Alta") por.push("Gama alta");
      if (g.brazo === "si" && c) por.push(c.tit.t);
      if (p.t && g.tacto !== "nose") por.push("Tacto " + p.t.toLowerCase());
      if (p.w && g.peso !== "da") por.push(p.w);
      if (p.ve) por.push(p.ve);
      return { p: p, sc: sc, por: por };
    }).sort(function (a, b) { return b.sc - a.sc; });
    var vistos = {}, out = [];
    r.forEach(function (x) { var fam = norm(x.p.m + " " + (x.p.mo || "")).replace(/\b20\d\d\b/g, "").split(" ").slice(0, 3).join(" "); if (!vistos[fam] && out.length < 6) { vistos[fam] = 1; out.push(x); } });
    return { lista: out, total: r.length, flojo: flojo.filter(function (x, i, a) { return a.indexOf(x) === i; }) };
  }
  function pintaElegir() {
    var paso = PREG.findIndex(function (q) { return GUIA[q.k] == null; });
    var h = BK() + '<h1 class="h-vista">Encuentra tu pala</h1>';
    // Lo ya contestado, en fichas que se pueden tocar para cambiarlo
    var hechas = PREG.filter(function (q) { return GUIA[q.k] != null; });
    if (hechas.length) h += '<div class="resp">' + hechas.map(function (q) { var o = q.o.filter(function (x) { return x[0] === GUIA[q.k]; })[0]; return '<button type="button" class="rsp" data-editar="' + q.k + '">' + esc(o ? o[1] : "") + "</button>"; }).join("") + "</div>";
    if (paso >= 0) {
      var q = PREG[paso];
      h += '<div class="pg-paso"><div class="pg-barra"><i data-w="' + Math.round(paso / PREG.length * 100) + '"></i></div><span class="pg-cuenta">' + (paso + 1) + " de " + PREG.length + "</span></div>" +
        '<div class="pg"><div class="pg-t">' + q.t + '</div><div class="pg-o">' +
        q.o.map(function (o) { return '<button type="button" class="op" data-resp="' + q.k + ":" + esc(o[0]) + '"><b>' + esc(o[1]) + "</b>" + (o[2] ? "<span>" + o[2] + "</span>" : "") + "</button>"; }).join("") + "</div></div>" +
        (paso > 0 ? '<button type="button" class="atras" data-editar="' + PREG[paso - 1].k + '">' + I_ATRAS + "Pregunta anterior</button>" : "");
    } else {
      var R = recomendar(GUIA);
      h += palaIdeal(R);
      h += '<div id="guiaRes" class="guia-res"><div class="lab">Para ti<small>' + R.total + (R.total === 1 ? " pala encaja" : " palas encajan") + "</small></div>";
      if (R.flojo.length) h += '<p class="nota-p">Ninguna cumplía todo: he dejado de mirar ' + R.flojo.join(" y ") + ".</p>";
      if (!R.lista.length) h += '<p class="vacio">Ninguna pala a la venta encaja. Prueba a subir el presupuesto o a cambiar la marca.</p>';
      else h += '<ol class="ranking">' + R.lista.map(function (x, k) {
        var p = x.p;
        return '<li><a class="rk" href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '"><span class="rk-n">' + (k + 1) + '</span><span class="rk-f">' + foto(p, 256) + '</span><span class="rk-t"><span class="pc-m">' + esc(p.m) + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + '</span><span class="rk-c">' + x.por.slice(0, 4).map(function (t) { return '<span class="mc">' + esc(t) + "</span>"; }).join("") + '</span><span class="pc-p">' + precioCorto(p) + "</span></span></a>" + btnCmp(p).replace('class="add"', 'class="add add-rk"') + "</li>";
      }).join("") + "</ol>";
      h += '<button type="button" class="btn-sec ancho" data-guia-reset>Empezar de nuevo</button></div>';
    }
    $("#v-lista").innerHTML = h;
    anchos($("#v-lista"));
  }
  function clave(t, x) { return '<div class="cl"><b>' + t + "</b><p>" + x + "</p></div>"; }


  /* ---------- Tu pala ideal, dibujada (con lo que tienen en común las recomendadas) ---------- */
  function moda(a) { var c = {}, m = null; a.forEach(function (x) { if (x == null) return; c[x] = (c[x] || 0) + 1; if (m == null || c[x] > c[m]) m = x; }); return m; }
  function palaIdeal(R) {
    var ls = R.lista.map(function (x) { return x.p; }); if (!ls.length) return "";
    var f = moda(ls.map(function (p) { return p.f; })) || "Lágrima";
    var t = moda(ls.map(function (p) { return tactoGrupo(p.t); }));
    var b = moda(ls.map(function (p) { return p.bn; }));
    var ws = ls.map(gramos).filter(Boolean), wmin = Math.min.apply(null, ws.map(function (w) { return w.min; })), wmax = Math.max.apply(null, ws.map(function (w) { return w.max; }));
    var pr = ls.map(function (p) { return p.h; }).filter(function (x) { return x != null; });
    var by = { Alto: 11, Medio: 20, Bajo: 29 }[b];
    var svg = '<svg class="ico-f ideal-f" viewBox="0 0 40 64" aria-hidden="true"><path class="cab" d="' + CAB[f] + '"/><path class="puente" d="M16.2 40.5 20 34.6l3.8 5.9"/><rect class="mango" x="16.6" y="40.5" width="6.8" height="20.5" rx="2.4"/><g class="ag">' + agujeros() + "</g>" +
      (by ? '<path class="bal-l" d="M1 ' + by + 'H39"/><circle class="bal-p" cx="20" cy="' + by + '" r="3.2"/>' : "") + "</svg>";
    var fila = function (k, v) { return v ? "<li><small>" + k + "</small><b>" + esc(v) + "</b></li>" : ""; };
    return '<div class="ideal"><div class="ideal-dib">' + svg + (by ? '<span class="ideal-bal">Balance ' + b.toLowerCase() + "</span>" : "") + '</div><div class="ideal-t"><span class="ideal-k">Tu pala ideal</span><ul>' +
      fila("Forma", f) + fila("Tacto", t) + fila("Peso", ws.length ? (wmin === wmax ? wmin + " g" : wmin + "–" + wmax + " g") : null) +
      fila("Precio hoy", pr.length ? (Math.min.apply(null, pr) === Math.max.apply(null, pr) ? eur(pr[0]) : eur(Math.min.apply(null, pr)) + " – " + eur(Math.max.apply(null, pr))) : null) + "</ul></div></div>";
  }

  /* ---------- Mapa de palas: control (→) contra potencia (↑) ---------- */
  var MAPA_P = 9999, MAPA_SEL = null;
  var BANDAS = [[100, "Menos de 100 €"], [200, "100–200 €"], [300, "200–300 €"], [1e9, "Más de 300 €"]];
  function banda(h) { for (var k = 0; k < BANDAS.length; k++) if (h < BANDAS[k][0]) return k; return 3; }
  function enMapa(p) { return p.h != null && p.r && p.r[0] != null && p.r[1] != null && (p.y || 0) >= 2024; }
  function xy(p, W, H, m) { return [m + (pct(ORDEN[1], p.r[1]) || 0) * (W - 2 * m), H - m - (pct(ORDEN[0], p.r[0]) || 0) * (H - 2 * m)]; }
  function miniMapa() {
    var pts = L.filter(enMapa).filter(function (_, k) { return k % 9 === 0; }).slice(0, 40);
    return '<svg viewBox="0 0 56 56"><path class="mm-ej" d="M5 51H52M5 51V4"/>' + pts.map(function (p) { var c = xy(p, 56, 56, 6); return '<circle class="mp b' + banda(p.h) + '" cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="2"/>'; }).join("") + "</svg>";
  }
  function pintaMapa() {
    var pts = L.filter(function (p) { return enMapa(p) && p.h <= MAPA_P; });
    var W = 340, H = 340, m = 18;
    var h = BK() + '<h1 class="h-vista">Mapa de palas</h1><p class="sub">Cada punto es una pala a la venta hoy. Toca una.</p>' +
      '<div class="filtros mapa-f">' + [[9999, "Todas"], [100, "Hasta 100 €"], [150, "Hasta 150 €"], [200, "Hasta 200 €"], [300, "Hasta 300 €"]].map(function (o) { return '<button type="button" class="chip' + (MAPA_P === o[0] ? " on" : "") + '" data-mapa-p="' + o[0] + '">' + o[1] + "</button>"; }).join("") + "</div>" +
      '<div class="mapa"><svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Mapa de ' + pts.length + ' palas: control contra potencia">' +
      '<path class="m-cuad" d="M' + W / 2 + " " + m + "V" + (H - m) + "M" + m + " " + H / 2 + "H" + (W - m) + '"/>' +
      '<text class="m-q" x="' + (W - m - 4) + '" y="' + (m + 14) + '" text-anchor="end">Potencia y control</text>' +
      '<text class="m-q" x="' + (m + 4) + '" y="' + (m + 14) + '">Más pegada</text>' +
      '<text class="m-q" x="' + (W - m - 4) + '" y="' + (H - m - 8) + '" text-anchor="end">Más control</text>' +
      pts.map(function (p) { var c = xy(p, W, H, m); return '<circle class="mp b' + banda(p.h) + (p.i === MAPA_SEL ? " sel" : "") + '" data-mp="' + esc(p.i) + '" cx="' + c[0].toFixed(1) + '" cy="' + c[1].toFixed(1) + '" r="' + (p.i === MAPA_SEL ? 9 : 6) + '"><title>' + esc(p.n) + "</title></circle>"; }).join("") +
      '</svg><span class="m-ej m-x">Control →</span><span class="m-ej m-y">Potencia →</span></div>' +
      '<div class="leyenda">' + BANDAS.map(function (b, k) { return '<span><i class="b' + k + '"></i>' + b[1] + "</span>"; }).join("") + "</div>" +
      '<div id="mapaSel"></div>';
    $("#v-lista").innerHTML = h;
    pintaMapaSel();
  }
  function pintaMapaSel() {
    document.querySelectorAll(".mapa .mp").forEach(function (c) { var on = c.dataset.mp === MAPA_SEL; c.classList.toggle("sel", on); c.setAttribute("r", on ? 9 : 6); if (on) c.parentNode.appendChild(c); });
    var p = MAPA_SEL && BY[MAPA_SEL], el = $("#mapaSel"); if (!el) return;
    if (!p) { el.innerHTML = ""; return; }
    el.innerHTML = '<a class="rk mapa-card" href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '"><span class="rk-f">' + foto(p, 256) + '</span><span class="rk-t"><span class="pc-m">' + esc(p.m) + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + '</span><span class="rk-c">' + chipsPala(p) + '</span><span class="pc-p">' + precioCorto(p) + '<span class="ver-f">Ver ficha' + I_IR + "</span></span></span></a>";
  }

  /* ---------- Sube de nivel: mejores en potencia o control, parecidas y a la venta ---------- */
  var SIGUE = { "Redonda": ["Redonda", "Lágrima", "Híbrida"], "Lágrima": ["Lágrima", "Diamante", "Híbrida"], "Híbrida": ["Híbrida", "Lágrima", "Diamante"], "Diamante": ["Diamante", "Lágrima", "Híbrida"] };
  function familia(p) { return norm(p.m + " " + (p.mo || "")).replace(/\b20\d\d\b/g, "").split(" ").slice(0, 3).join(" "); }
  function subeNivel(p) {
    if (!p.r || p.r[0] == null || p.r[1] == null || !p.f) return [];
    var qp = pct(ORDEN[0], p.r[0]), qc = pct(ORDEN[1], p.r[1]), base = p.h || p.p || 150, tope = Math.max(base * 1.6, base + 100), fa = familia(p);
    var r = L.filter(function (c) {
      if (c.i === p.i || c.h == null || !c.r || c.r[0] == null || c.r[1] == null || (c.y || 0) < 2024 || c.h > tope) return false;
      if ((SIGUE[p.f] || []).indexOf(c.f) < 0 || familia(c) === fa) return false;
      var dp = pct(ORDEN[0], c.r[0]) - qp, dc = pct(ORDEN[1], c.r[1]) - qc;
      return dp > -0.05 && dc > -0.05 && dp + dc >= 0.12;
    }).map(function (c) { var dp = pct(ORDEN[0], c.r[0]) - qp, dc = pct(ORDEN[1], c.r[1]) - qc; return { p: c, dp: dp, dc: dc, sc: dp + dc + (pct(ORDEN_S, c.s) || 0) * 0.3 }; })
      .sort(function (a, b) { return b.sc - a.sc; });
    var vis = {}, out = [];
    r.forEach(function (x) { var f2 = familia(x.p); if (!vis[f2] && out.length < 3) { vis[f2] = 1; out.push(x); } });
    return out;
  }
  function bloqueSube(p) {
    var r = subeNivel(p); if (!r.length) return "";
    return '<div class="bloque"><div class="lab">Sube de nivel<small>mejores y parecidas a esta</small></div><div class="sube">' + r.map(function (x) {
      var c = x.p, ch = [];
      if (x.dp >= 0.08) ch.push("Más potencia"); if (x.dc >= 0.08) ch.push("Más control");
      return '<a class="sb" href="' + url({ p: c.i }) + '" data-ficha="' + esc(c.i) + '"><span class="sb-f">' + foto(c, 256) + '</span><span class="pc-m">' + esc(c.m) + '</span><span class="sb-n">' + esc(c.mo || c.n) + '</span><span class="sb-c">' + ch.map(function (t) { return "<i>" + t + "</i>"; }).join("") + "</span><b>" + eur(c.h) + "</b></a>";
    }).join("") + "</div></div>";
  }

  /* ---------- Historial del precio nuevo (lo apunta el servidor cada día) ---------- */
  var HIST = {}, RS = null;
  function fechaC(d) { var x = String(d).split("-"); return +x[2] + "/" + +x[1]; }
  function grafHist(h) {
    if (!h || h.length < 2) return '<p class="hist-v">' + I_GRAF + "Historial de precio: se apunta cada día desde el 1/12/2026</p>";
    var W = 300, H = 70, v = h.map(function (x) { return x[1]; }), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), rg = mx - mn || 1;
    var pts = h.map(function (x, k) { return [(k / (h.length - 1)) * (W - 8) + 4, mx === mn ? H / 2 : 8 + (1 - (x[1] - mn) / rg) * (H - 16)]; });
    var ult = pts[pts.length - 1], kmin = v.indexOf(mn);
    return '<div class="hist"><div class="hist-c"><small>Precio nuevo · ' + h.length + ' días</small><span>' + (mx === mn ? "Sin cambios" : "Mínimo " + eur(mn) + " el " + fechaC(h[kmin][0])) + "</span></div>" +
      '<svg viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-label="Precio de ' + eur(v[0]) + " a " + eur(v[v.length - 1]) + '"><polyline points="' + pts.map(function (c) { return c[0].toFixed(1) + "," + c[1].toFixed(1); }).join(" ") + '"/><circle cx="' + ult[0].toFixed(1) + '" cy="' + ult[1].toFixed(1) + '" r="3.5"/></svg>' +
      '<div class="hist-e"><span>' + fechaC(h[0][0]) + " · " + eur(v[0]) + "</span><span>" + (h[h.length - 1][0] === new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }) ? "Hoy" : fechaC(h[h.length - 1][0])) + " · " + eur(v[v.length - 1]) + "</span></div></div>";
  }

  /* ---------- ¿Lo compro? (mismas reglas que /api/palas/veredicto) ---------- */
  function encaja(p, g, pide) {
    if (!g || !g.nivel) return null;
    var w = gramos(p), t = p.t || "";
    if (g.precio && pide > +g.precio) return { ok: false, t: "Por encima de tu presupuesto (" + eur(+g.precio) + ")" };
    if (g.nivel === "ini" && p.f === "Diamante") return { ok: false, t: "Diamante: exigente si estás empezando" };
    if (g.peso === "lig" && w && w.min >= 360) return { ok: false, t: "Más pesada de lo que prefieres (" + p.w + ")" };
    if (g.tacto === "bla" && /Duro/.test(t)) return { ok: false, t: "Más dura de lo que te gusta" };
    if (g.tacto === "dur" && /Blando/.test(t)) return { ok: false, t: "Más blanda de lo que te gusta" };
    return { ok: true, t: "Encaja con lo que buscas en «Encuentra tu pala»" };
  }
  function veredictoCompra(pide, p) {
    if (!pide || !p) return null;
    var nueva = p.h, an = ANUN[p.i], mot = [], v;
    if (nueva != null && pide >= nueva) { v = "no"; mot.push("Nueva cuesta " + eur(nueva) + (p.ht ? " en " + p.ht : "") + ": te sale igual o mejor en tienda"); }
    else {
      var ref = an && an.n >= 3 ? { v: an.med, t: "lo que se pide de media en " + an.n + " anuncios de esta pala" } :
        RS && RS.n >= 10 && nueva != null ? { v: nueva * RS.med, t: "lo que se suele pedir de segunda mano (" + Math.round(RS.med * 100) + " % de la nueva)" } : null;
      if (ref) { var r = pide / ref.v; v = r <= 0.9 ? "si" : r <= 1.1 ? "espera" : "no"; mot.push((r < 1 ? Math.round((1 - r) * 100) + " % por debajo de " : r > 1 ? Math.round((r - 1) * 100) + " % por encima de " : "Justo ") + ref.t + " (" + eur(Math.round(ref.v)) + ")"); }
      if (nueva != null) mot.push(Math.round((1 - pide / nueva) * 100) + " % menos que nueva (" + eur(nueva) + ")");
      if (!ref) { if (nueva == null) return null; v = "espera"; mot.push("Aún no hay anuncios suficientes para saber si es buen precio"); }
    }
    var c = codo(p);
    if (c && c.tit.c === "mal") { if (GUIA.brazo === "si") { v = "no"; mot.unshift("Exigente con el brazo, y dijiste que te molesta"); } else mot.push("Exigente con el brazo"); }
    else if (c && c.tit.c === "ok") mot.push("Amable con el brazo");
    var e = encaja(p, GUIA, pide);
    if (e) { if (!e.ok && v === "si") v = "espera"; mot.push(e.t); }
    return { v: v, motivos: mot.slice(0, 3) };
  }

  /* ---------- Ficha ---------- */
  var TACTOS = ["Blando", "Medio-Blando", "Medio", "Medio-Duro", "Duro"];
  function seg(lab, ops, val, extra) {
    var sin = val == null || ops.indexOf(val) < 0;
    return '<div class="bloque"><div class="lab">' + lab + (extra ? "<small>" + extra + "</small>" : "") + '</div><div class="seg' + (sin ? " sin" : "") + (lab === "Forma" ? " seg-f" : "") + '">' +
      ops.map(function (o) { return '<div class="' + (o === val ? "on" : "") + '">' + (lab === "Forma" ? icoForma(o) : "") + "<span>" + esc(o) + "</span></div>"; }).join("") + "</div></div>";
  }
  function dato(lab, val) {
    if (val == null || val === "") return '<div class="dato sin"><small>' + lab + "</small><b>sin dato</b></div>";
    return '<div class="dato"><small>' + lab + "</small><b>" + esc(val) + "</b></div>";
  }
  function comoJuega(p) {
    if (!p.r) return "";
    var h = '<div class="bloque"><div class="lab">Cómo juega<small>comparada con ' + L.length.toLocaleString("es") + ' palas</small></div><div class="cj">';
    p.r.forEach(function (v, i) {
      var n = nivel(pct(ORDEN[i], v)); if (n == null) return;
      var pts = ""; for (var k = 0; k < 5; k++) pts += '<i class="' + (k <= n ? "on" : "") + '"></i>';
      h += '<div class="cj-f"><span>' + ATR[i] + '</span><span class="pts n' + n + '">' + pts + "</span><b>" + NIV[n] + "</b></div>";
    });
    return h + "</div></div>";
  }
  function galeria(p) {
    var fotos = [];
    var u1 = img(p, 512); if (u1) fotos.push(u1);
    (p.g || []).forEach(function (u, k) { if (!(u1 && k === 0)) fotos.push(u); });
    if (!fotos.length) return '<div class="gal"><div class="gal-pista"><div class="gal-foto">' + SIL + "</div></div></div>";
    return '<div class="gal"><div class="gal-pista" id="galPista">' + fotos.map(function (u, k) { return '<div class="gal-foto' + (k && u1 ? " t" : !u1 ? " t" : "") + '"><img src="' + esc(u) + '" alt="' + esc(p.n) + " · foto " + (k + 1) + '"' + (k ? ' loading="lazy"' : "") + "></div>"; }).join("") + "</div>" +
      (fotos.length > 1 ? '<div class="gal-puntos" id="galPuntos">' + fotos.map(function (_, k) { return '<i class="' + (k ? "" : "on") + '"></i>'; }).join("") + "</div>" : "") + "</div>";
  }
  var RATIO = (function () {
    var por = {};
    L.forEach(function (p) { if (p.y && p.p && p.h && p.h <= p.p) (por[p.y] = por[p.y] || []).push(p.h / p.p); });
    var o = {};
    Object.keys(por).forEach(function (y) { var a = por[y].sort(function (x, z) { return x - z; }); if (a.length >= 8) o[y] = { m: a[Math.floor(a.length / 2)], n: a.length }; });
    return o;
  })();
  var ANUN = {};
  function bloquePrecio(p) {
    var h = '<div class="bloque precio-b"><div class="lab">Nueva</div><div class="pn">';
    var barata = (p.ti || []).filter(function (t) { return t.p != null && t.u; })[0];
    if (p.h != null) h += '<div><small>Desde</small><b class="gr">' + eur(p.h) + '</b><span class="pie-c">' + esc((p.ht || "") + (p.hf ? " · " + p.hf : "")) + "</span></div>";
    else h += '<div class="sin"><small>Hoy</small><b>sin precio en tiendas</b><span class="pie-c">Puede estar agotada o no venderse ya. Mira las tiendas de abajo.</span></div>';
    if (p.p != null) h += '<div><small>Precio de salida</small><b class="tach">' + eur(p.p) + "</b>" + (p.h != null && p.p > p.h ? '<span class="pie-c baja">' + Math.round((1 - p.h / p.p) * 100) + " % más barata hoy</span>" : "") + "</div>";
    h += "</div>" + bloqueAviso(p) + (barata ? '<a class="comprar" href="' + esc(barata.u) + '" target="_blank" rel="noopener">Comprar en ' + esc(barata.t) + " por " + eur(barata.p) + I_EXT + "</a>" : "") + grafHist(HIST[p.i]);
    var ti = (p.ti || []).filter(function (t) { return t.p != null || t.u; });
    if (ti.length) {
      h += '<ul class="tiendas">' + ti.map(function (t) {
        var dentro = "<span>" + esc(t.t) + "</span><b>" + (t.p != null ? eur(t.p) : "Ver") + "</b>" + (t.u ? I_EXT : "");
        return "<li>" + (t.u ? '<a href="' + esc(t.u) + '" target="_blank" rel="noopener">' + dentro + "</a>" : '<div class="nl">' + dentro + "</div>") + "</li>";
      }).join("") + "</ul>";
    }
    var q = encodeURIComponent(busqueda(p));
    h += '<div class="buscar-en"><span>Buscar en</span>' + TIENDAS_ES.map(function (t) { return '<a href="' + t[1] + q + '" target="_blank" rel="noopener">' + t[0] + "</a>"; }).join("") + "</div></div>";
    // Segunda mano
    var an = ANUN[p.i], ra = RATIO[p.y];
    h += '<div class="bloque segunda"><div class="lab">Segunda mano</div>';
    if (an && an.n >= 3) h += '<div class="sm-dato"><small>Lo que piden en anuncios analizados aquí</small><b>' + eur(an.med) + '</b><span>' + an.n + " anuncios · de " + eur(an.min) + " a " + eur(an.max) + "</span></div>";
    h += '<div class="sm-ref">' +
      (p.h != null ? '<div><small>Tope razonable</small><b>' + eur(p.h) + "</b><span>Si piden más, cómprala nueva" + (p.ht ? " en " + esc(p.ht) : "") + "</span></div>" : "") +
      (ra && p.y ? '<div><small>Palas de ' + p.y + " hoy, nuevas</small><b>−" + Math.round((1 - ra.m) * 100) + ' %</b><span>de su precio de salida (media de ' + ra.n + " palas)</span></div>" : "") + "</div>" +
      '<div class="sm-b"><a class="sm vinted" href="/api/palas/ir?d=vinted&q=' + q + '" target="_blank" rel="noopener"><b>Vinted</b><span>Ver anuncios de esta pala</span>' + I_EXT + "</a>" +
      '<a class="sm walla" href="/api/palas/ir?d=wallapop&q=' + q + '" target="_blank" rel="noopener"><b>Wallapop</b><span>De más barato a más caro</span>' + I_EXT + "</a></div>" +
      (an && an.n >= 3 ? "" : '<p class="nota-p">Cada anuncio que analizas aquí suma su precio a esta pala. Con 3 anuncios sale lo que se pide de media.</p>') + "</div>";
    return h;
  }
  function bloqueCodo(p) {
    var c = codo(p); if (!c) return "";
    return '<div class="bloque"><div class="lab">Codo y muñeca</div><div class="codo"><div class="codo-t ' + c.tit.c + '">' + (c.tit.c === "ok" ? I_OKC : c.tit.c === "mal" ? I_AV : I_MED) + "<b>" + c.tit.t + '</b></div><p class="codo-por">' + esc(c.tit.por) + "</p><ul>" +
      c.f.map(function (f) { return '<li class="' + f.c + '">' + (f.c === "ok" ? I_OKC : f.c === "av" ? I_AV : I_MED) + "<span><b>" + esc(f.t) + "</b>" + esc(f.d) + "</span></li>"; }).join("") + "</ul></div></div>";
  }
  function pintaFicha(p) {
    var on = cmp.indexOf(p.i) >= 0, v = valoracion(p);
    var tags = (p.y ? '<span class="tag lima">' + p.y + "</span>" : "") + (p.j ? '<span class="tag ink">' + esc(p.j) + "</span>" : "");
    var balExtra = p.bh ? "lo habitual en su forma" : (p.b && p.b !== p.bn ? p.b : "");
    $("#v-ficha").innerHTML =
      BK() +
      '<div class="fi"><div class="fi-izq">' + galeria(p) + '<div class="fi-tags">' + tags + "</div></div>" +
      '<div class="bloque fi-der">' +
        '<div class="fi-cab"><span class="pc-m">' + esc(p.m || "") + '</span><h1 class="fi-n">' + esc(p.mo || p.n) + "</h1>" +
          '<div class="insignias">' +
            (p.ga ? '<span class="ins"><b>Gama ' + p.ga.toLowerCase() + "</b>" + esc(p.gp || "") + "</span>" : "") +
            (p.ve ? '<span class="ins top"><b>Ventas</b>' + esc(p.ve) + "</span>" : "") +
          "</div>" +
          "</div>" +
        bloquePrecio(p) +
        seg("Forma", ["Redonda", "Lágrima", "Diamante"], p.f === "Híbrida" ? null : p.f, p.f === "Híbrida" ? "Híbrida" : "") +
        seg("Tacto", TACTOS, p.t) +
        seg("Balance", ["Bajo", "Medio", "Alto"], p.bn, balExtra) +
        comoJuega(p) +
        bloqueCodo(p) +
        bloqueSube(p) +
        '<div class="bloque"><div class="lab">Ficha técnica</div><div class="datos">' + dato("Peso", p.w) + dato("Jugador", p.j) + dato("Núcleo", p.nu) + dato("Caras", p.ca) + dato("Marco", p.ma) + dato("Año", p.y) + "</div></div>" +
        '<div class="acciones"><button type="button" class="btn-sec" data-cmp="' + esc(p.i) + '" aria-pressed="' + on + '">' + (on ? I_OK + "En comparar" : I_CMP + "Comparar") + "</button></div>" +
      "</div></div>";
    anchos($("#v-ficha"));
    var g = $("#galPista"), pu = $("#galPuntos");
    if (g && pu) g.addEventListener("scroll", function () { var k = Math.round(g.scrollLeft / g.clientWidth); pu.querySelectorAll("i").forEach(function (d, j) { d.classList.toggle("on", j === k); }); }, { passive: true });
    precioVivo(p);
  }
  var pedidos = {};
  function precioVivo(p) {
    if (pedidos[p.i]) return;
    pedidos[p.i] = 1;
    fetch("/api/palas/precio?id=" + encodeURIComponent(p.i)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      if (d.anuncios) ANUN[p.i] = d.anuncios;
      if (d.hist) HIST[p.i] = d.hist;
      if (d.rs) RS = d.rs;
      // Ofertas de tiendas de España con enlace directo (el servidor ya quita otros países y otras palas)
      if (d.ok && d.ofertas && d.ofertas.length) {
        p.ti = p.ti || [];
        d.ofertas.forEach(function (o) {
          if (HOY_L.indexOf(o.t.toLowerCase()) >= 0) return; // esa tienda ya está leída hoy directamente: manda su precio
          var t = p.ti.filter(function (x) { return x.t.toLowerCase() === o.t.toLowerCase(); })[0];
          if (!t) p.ti.push({ t: o.t, p: o.p, u: o.u });
          else if (t.p == null || o.p < t.p) { t.p = o.p; t.u = o.u; }
        });
        p.ti.sort(function (a, b) { return (a.p == null ? 1e9 : a.p) - (b.p == null ? 1e9 : b.p); });
        var conp = p.ti.filter(function (x) { return x.p != null; });
        if (conp.length) { var cambia = p.ht !== conp[0].t || p.h !== conp[0].p; p.h = conp[0].p; p.ht = conp[0].t; p.hn = conp.length; if (cambia && d.fecha) p.hf = d.fecha.replace(/^(\d+)\/(\d+)$/, function (_, a, b) { return a + " " + MESES[+b - 1]; }); }
      }
      if (d.pvp != null && p.p == null) p.p = d.pvp;
      if (!$("#v-ficha").hidden && history.state && history.state.p === p.i) {
        var b = $(".precio-b"), s2 = $(".segunda"), tmp = document.createElement("div");
        tmp.innerHTML = bloquePrecio(p);
        if (b) b.replaceWith(tmp.children[0]);
        if (s2) s2.replaceWith(tmp.children[0]);
      }
    }).catch(function () {});
  }


  /* ---------- Comparar ---------- */
  var DUOS = [
    ["nox-at10-luxury-genius-18k-alum-2026-agustin-tapia", "adidas-metalbone-hrd-plus-2026-ale-galan"],
    ["bullpadel-vertex-05-2026-juan-tello", "bullpadel-hack-04-2026-paquito-navarro"],
    ["nox-at10-genius-18k-alum-2025-agustin-tapia", "nox-at10-luxury-genius-18k-alum-2026-agustin-tapia"],
    ["babolat-viper-3-0-2026-juan-lebron", "head-extreme-pro-2026"],
    ["bullpadel-neuron-02-2026-fede-chingotto", "babolat-counter-viper-2026"],
    ["adidas-metalbone-3-4-2025-ale-galan", "adidas-metalbone-hrd-plus-2026-ale-galan"],
    ["nox-at10-genius-attack-18k-alum-2026", "bullpadel-hack-04-2026-paquito-navarro"],
    ["bullpadel-indiga-ctr-2026", "head-extreme-evo-2026"]
  ].filter(function (d) { return BY[d[0]] && BY[d[1]]; });
  function duos() {
    return '<div class="bloque"><div class="lab">Comparaciones rápidas</div><div class="duos">' + DUOS.map(function (d) {
      var a = BY[d[0]], b = BY[d[1]];
      return '<button type="button" class="duo" data-duo="' + d.join(",") + '"><span class="duo-f">' + foto(a, 256) + "</span><span class=\"vs-t\">vs</span><span class=\"duo-f\">" + foto(b, 256) + '</span><span class="duo-n">' + esc(a.mo || a.n) + "<i>vs</i>" + esc(b.mo || b.n) + "</span></button>";
    }).join("") + "</div></div>";
  }
  function pintaComparar() {
    var ps = cmp.map(function (id) { return BY[id]; }).filter(Boolean);
    var buscador = '<div class="cmp-add"><label class="sr" for="cmpQ">Añadir pala</label><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input id="cmpQ" type="search" placeholder="' + (ps.length >= 4 ? "Máximo 4: quita una para añadir" : ps.length ? "Añade otra pala" : "Escribe una pala para empezar") + '" autocomplete="off"' + (ps.length >= 4 ? " disabled" : "") + '><div class="sug" id="sug" hidden></div></div>';
    var h = '<div class="cmp-tit"><h1 class="h-vista">Comparar</h1>' + (ps.length ? '<button type="button" class="vaciar" data-vaciar>Vaciar</button>' : "") + "</div>" + buscador;
    if (ps.length < 2) {
      if (ps.length === 1) h += '<div class="cmp-uno"><span class="duo-f">' + foto(ps[0], 128) + '</span><div><b>' + esc(ps[0].mo || ps[0].n) + '</b><span>Añade otra pala con el buscador de arriba o con «Comparar» en el catálogo.</span></div><button type="button" class="quita" data-cmp="' + esc(ps[0].i) + '" aria-label="Quitar"><span>' + I_X + "</span></button></div>";
      $("#v-comparar").innerHTML = h + duos(); conectaBuscador(); return;
    }
    var cols = "c" + ps.length;
    h += '<div class="cmp-pega ' + cols + '">' + ps.map(function (p, k) { return '<div class="cp"><span class="cp-l">' + "ABCD"[k] + '</span><span class="cp-f">' + foto(p, 128) + '</span><span class="cp-n">' + esc((p.mo || p.n).replace(/\s+20\d\d.*$/, "")) + "</span></div>"; }).join("") + "</div>";
    h += '<div class="cmp"><div class="cmp-cab ' + cols + '">' +
      ps.map(function (p) {
        return '<div class="cmp-col"><a href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '" class="sinsub"><div class="foto">' + foto(p, 256) + '<span class="cp-l grande">' + "ABCD"[ps.indexOf(p)] + '</span></div><div class="pc-txt"><span class="pc-m">' + esc(p.m || "") + (p.y ? " · " + p.y : "") + '</span><span class="pc-n">' + esc(p.mo || p.n) + "</span></div></a>" +
          '<button type="button" class="quita" data-cmp="' + esc(p.i) + '" aria-label="Quitar ' + esc(p.n) + '"><span>' + I_X + "</span></button></div>";
      }).join("") + "</div>";
    var filas = [
      ["Nueva hoy desde", function (p) { return p.h; }, 2],
      ["Forma", function (p) { return p.f; }],
      ["Tacto", function (p) { return p.t; }],
      ["Balance", function (p) { return p.bn ? p.bn + (p.bh ? " (habitual)" : "") : null; }],
      ["Peso", function (p) { return p.w; }],
      ["Potencia", function (p) { return p.r && p.r[0]; }, 1, 0],
      ["Control", function (p) { return p.r && p.r[1]; }, 1, 1],
      ["Salida de bola", function (p) { return p.r && p.r[2]; }, 1, 2],
      ["Manejo", function (p) { return p.r && p.r[3]; }, 1, 3],
      ["Punto dulce", function (p) { return p.r && p.r[4]; }, 1, 4],
      ["Codo y muñeca", function (p) { var c = codo(p); return c && c.tit.t.replace(" con el brazo", "").replace(" para el brazo", ""); }],
      ["Gama", function (p) { return p.ga; }],
      ["Precio de salida", function (p) { return p.p; }, 2],
      ["Caras", function (p) { return p.ca; }],
      ["Núcleo", function (p) { return p.nu; }],
      ["Jugador", function (p) { return p.j; }]
    ];
    filas.forEach(function (f) {
      var vals = ps.map(f[1]);
      var con = vals.filter(function (v) { return v != null && v !== ""; });
      var mejor = null;
      if (f[2] === 1 && con.length > 1) mejor = Math.max.apply(null, con);
      if (f[2] === 2 && f[0] === "Nueva hoy desde" && con.length > 1) mejor = Math.min.apply(null, con);
      var moda = null;
      if (!f[2] && con.length > 1) { var cu = {}; con.forEach(function (v) { cu[v] = (cu[v] || 0) + 1; }); var top = Object.keys(cu).sort(function (a, b) { return cu[b] - cu[a]; })[0]; if (cu[top] >= 2 && cu[top] < con.length) moda = top; }
      h += '<div class="fila"><div class="lab">' + f[0] + '</div><div class="celdas ' + cols + '">' + vals.map(function (v) {
        if (v == null || v === "") return '<div class="celda sin">sin dato</div>';
        var dif = (mejor != null && v === mejor && con.some(function (x) { return x !== mejor; })) || (moda != null && String(v) !== moda);
        var inner;
        if (f[2] === 1) { var n = nivel(pct(ORDEN[f[3]], v)); var pts = ""; for (var k = 0; k < 5; k++) pts += '<i class="' + (k <= n ? "on" : "") + '"></i>'; inner = '<span class="pts n' + n + '">' + pts + "</span>" + NIV[n]; }
        else inner = f[2] === 2 ? eur(v) : esc(v);
        return '<div class="celda' + (dif ? " dif" : "") + '">' + inner + "</div>";
      }).join("") + "</div></div>";
    });
    h += '</div><p class="leyenda"><i></i>En lima: la mejor en cada punto de juego y la más barata. Con 3 o 4 palas, también la que se sale de las demás.</p>' + duos();
    $("#v-comparar").innerHTML = h;
    conectaBuscador();
    pegaCmp();
  }
  // Cabecera pequeña con las palas (A, B, C…) cuando la grande sale de la pantalla
  function pegaCmp() {
    var cab = $(".cmp-cab"), peg = $(".cmp-pega");
    if (!cab || !peg || $("#v-comparar").hidden) return;
    // La barra de cristal está arriba (pegada) en escritorio y abajo en el móvil
    var gd = $(".gd"), alto = 0;
    if (gd && getComputedStyle(gd).position !== "fixed") alto = gd.offsetHeight + 11;
    peg.style.top = Math.max(0, alto - 1) + "px";
    peg.classList.toggle("ver", cab.getBoundingClientRect().bottom < alto);
  }
  window.addEventListener("scroll", pegaCmp, { passive: true });
  function busca(q, n) {
    var t = norm(q).split(" ").filter(Boolean); if (!t.length) return [];
    return L.filter(function (p) { var s = p._q || (p._q = norm(p.n + " " + p.m + " " + (p.j || ""))); return t.every(function (w) { return s.indexOf(w) >= 0; }); })
      .sort(function (a, b) { return (b.h != null) - (a.h != null) || (b.y || 0) - (a.y || 0); }).slice(0, n || 6);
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
      return { p: p, sc: sc - sobran * 0.3 + (p.h != null ? 0.2 : 0) };
    }).filter(function (x) { return x.sc >= 4; }).sort(function (a, b) { return b.sc - a.sc; }).slice(0, 8);
  }
  var ULT = null;
  $("#analizar").addEventListener("click", function () {
    if (!IMG) return;
    var btn = this; btn.disabled = true;
    $("#resultado").innerHTML = '<div class="cargando"><i></i>Leyendo la captura…</div>';
    fetch("/api/palas/analizar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ img: IMG }) })
      .then(function (r) { return r.json().catch(function () { return { error: "Respuesta no válida" }; }); })
      .then(function (d) {
        btn.disabled = false;
        if (!d || !d.ok) { $("#resultado").innerHTML = '<div class="error">' + esc((d && d.error) || "No se pudo analizar.") + "</div>"; return; }
        var l = d.lectura || {};
        if (l.precio && !$("#pide").value) $("#pide").value = l.precio;
        var cand = empareja(l);
        var duda = !cand.length || l.confianza === "baja" || (cand[1] && cand[1].sc >= cand[0].sc - 0.5);
        ULT = { l: l, cand: cand, elegida: cand[0] ? cand[0].p.i : null, duda: duda };
        pintaResultado();
        if (ULT.elegida) cargaAnuncios(ULT.elegida);
      })
      .catch(function () { btn.disabled = false; $("#resultado").innerHTML = '<div class="error">Sin conexión con el analizador. Prueba otra vez.</div>'; });
  });
  $("#pide").addEventListener("input", function () { if (ULT) { ULT.enviado = 0; pintaResultado(); } });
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
    var vc = veredictoCompra(pide, p);
    if (vc) {
      var VT = { si: ["SÍ", "Buen precio"], espera: ["ESPERA", "Negocia o mira otros anuncios"], no: ["NO", "No te compensa"] }[vc.v];
      h += '<div class="compra c-' + vc.v + '"><div class="compra-v"><small>¿Lo compro?</small><b>' + VT[0] + "</b><span>" + VT[1] + '</span></div><ul class="compra-m">' + vc.motivos.map(function (m) { return "<li>" + esc(m) + "</li>"; }).join("") + "</ul></div>";
    } else if (p && !pide) h += '<div class="compra c-nada"><div class="compra-v"><small>¿Lo compro?</small><b>?</b><span>Escribe lo que piden</span></div></div>';
    var an = p && ANUN[p.i];
    var ref = an && an.n >= 3 ? { t: "Lo que se suele pedir", v: an.med, n: an.n } : null;
    var niv = null, txt = "";
    if (pide && p) {
      if (ref) {
        var d1 = pide / ref.v;
        niv = d1 <= 0.9 ? 0 : d1 <= 1.1 ? 1 : 2;
        txt = (d1 < 1 ? Math.round((1 - d1) * 100) + " % por debajo" : d1 > 1 ? Math.round((d1 - 1) * 100) + " % por encima" : "Justo") + " de lo que piden de media en " + ref.n + " anuncios analizados aquí.";
      } else if (p.h != null) {
        var d2 = pide / p.h;
        niv = d2 >= 1 ? 2 : null;
        txt = d2 >= 1 ? "Nueva cuesta " + eur(p.h) + (p.ht ? " en " + esc(p.ht) : "") + ": mejor comprarla nueva." : Math.round((1 - d2) * 100) + " % menos que nueva (" + eur(p.h) + "). Aún no hay anuncios suficientes para saber lo que se pide de media.";
      } else txt = "Sin precio de tienda ni anuncios para comparar.";
    } else txt = "Escribe lo que piden para compararlo.";
    h += '<div class="tarj"><div class="lab">Precio</div>' +
      '<div class="vs"><div><small>Piden</small><b>' + (pide ? eur(pide) : "—") + "</b></div>" + (ref ? '<div><small>Se suele pedir</small><b>' + eur(ref.v) + "</b></div>" : '<div><small>Nueva desde</small><b>' + (p && p.h != null ? eur(p.h) : "—") + "</b></div>") + "</div>" +
      '<p class="nota-p">' + txt + "</p></div>";
    if (pide && p && !ULT.enviado) { ULT.enviado = 1; enviaAnuncio(p.i, pide); }
    var al = (l.alertas || []).filter(Boolean);
    var est = al.length ? 2 : l.confianza === "alta" ? 0 : 1;
    h += '<div class="tarj"><div class="lab">¿Original?</div><div class="verd"><div class="' + (est === 0 ? "on v-bien" : "") + '">Nada raro a la vista</div><div class="' + (est === 1 ? "on" : "") + '">No se puede asegurar</div><div class="' + (est === 2 ? "on v-mal" : "") + '">Revisa esto</div></div>' +
      (al.length ? '<ul class="alertas">' + al.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" : "") +
      '<p class="nota-p">Con una foto nadie puede asegurar que es original. Compara los detalles con las fotos oficiales.</p>' +
      (p ? '<div class="dos"><figure><div class="ph"><img src="' + IMG + '" alt="Foto del anuncio"></div><figcaption>Anuncio</figcaption></figure><figure><div class="ph">' + foto(p, 512, "of") + "</div><figcaption>Oficial</figcaption></figure></div>" : "") + "</div>";
    if (l.estado) h += '<div class="tarj"><div class="lab">Estado según el anuncio</div><p class="m0">' + esc(l.estado) + "</p></div>";
    if (p) {
      var cd = codo(p), vv = valoracion(p);
      h += '<div class="tarj"><div class="lab">La pala</div><div class="insignias">' + (p.ga ? '<span class="ins"><b>Gama ' + p.ga.toLowerCase() + "</b>" + esc(p.gp || "") + "</span>" : "") + (cd ? '<span class="ins"><b>' + cd.tit.t + "</b></span>" : "") + "</div>" +
        seg("Forma", ["Redonda", "Lágrima", "Diamante"], p.f) + seg("Tacto", TACTOS, p.t) + seg("Balance", ["Bajo", "Medio", "Alto"], p.bn, p.bh ? "lo habitual en su forma" : "") +
        '<a class="btn-prim" href="' + url({ p: p.i }) + '" data-ficha="' + esc(p.i) + '">Ver ficha completa</a></div>';
    }
    $("#resultado").innerHTML = h;
    var s = $("#otraSel"); if (s) s.addEventListener("change", function () { ULT.elegida = s.value || null; ULT.tocada = true; ULT.enviado = 0; pintaResultado(); if (ULT.elegida) cargaAnuncios(ULT.elegida); });
  }

  // Guarda el precio del anuncio (sin datos personales) para calcular lo que se pide por cada pala
  var envioT;
  function enviaAnuncio(id, precio) {
    clearTimeout(envioT);
    envioT = setTimeout(function () {
      fetch("/api/palas/anuncio", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: id, precio: precio }) }).catch(function () {});
    }, 2500);
  }
  function cargaAnuncios(id) {
    if (ANUN[id]) return;
    fetch("/api/palas/precio?id=" + encodeURIComponent(id)).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) { if (d && d.rs) RS = d.rs; if (d && d.anuncios) { ANUN[id] = d.anuncios; if (ULT && ULT.elegida === id) pintaResultado(); } }).catch(function () {});
  }

  /* ---------- Arranque ---------- */
  var st = leeUrl();
  history.replaceState(st, "", url(st));
  guardaCmp();
  pinta(st);
  compruebaAvisos();
  cargaHoy();
})();
