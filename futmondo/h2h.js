/* Últimos enfrentamientos guardados (05/12/2026).
   FotMob nos bloquea desde el 1/12/2026, así que los cara a cara son una foto fija:
   resultados de openfootball/espana (dominio público, LaLiga y Segunda desde 2012/13)
   más los resultados de esta temporada que ya teníamos, hasta el 5/12/2026.
   No se actualiza. Archivo: /futmondo/h2h.json (códigos de club de teams.js).
   Uso: EduH2H.box(local, visitante) → elemento que se rellena solo. */
(function () {
  var NOM = { fcb: "Barça", ath: "Athletic", atm: "Atleti", rma: "Real Madrid", bet: "Betis", rso: "Real Sociedad", cel: "Celta", ala: "Alavés", dep: "Deportivo", ray: "Rayo", esp: "Espanyol", get: "Getafe", elc: "Elche", osa: "Osasuna", vil: "Villarreal", val: "Valencia", sev: "Sevilla", lev: "Levante", mal: "Málaga", rac: "Racing" };
  var data = null, prom = null;
  function load() {
    if (data) return Promise.resolve(data);
    if (!prom) prom = fetch("/futmondo/h2h.json?v=1").then(function (r) { return r.json(); }).then(function (d) { data = d; return d; }).catch(function () { prom = null; return null; });
    return prom;
  }
  function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function fecha(iso) { var p = iso.split("-"); return +p[2] + "/" + +p[1] + "/" + p[0]; }
  function box(home, away, homeCrest, awayCrest) {
    var b = mk("section", "h2hx");
    b.appendChild(mk("h3", "h2hx-t", "Últimos enfrentamientos"));
    var T = window.EduTeams; if (!T) return b;
    var h = T.canon(home), a = T.canon(away), CR = {};
    if (homeCrest) CR[h] = homeCrest;
    if (awayCrest) CR[a] = awayCrest;
    function crest(k) {
      if (!CR[k]) return null;
      var im = mk("img", "h2hx-cr"); im.alt = ""; im.loading = "lazy"; im.src = CR[k];
      im.addEventListener("error", function () { im.remove(); });
      return im;
    }
    load().then(function (d) {
      if (!d || !d.p) { b.appendChild(mk("p", "h2hx-n", "Sin datos ahora mismo.")); return; }
      var k = [h, a].sort().join("|"), L = d.p[k];
      if (!L || !L.length) { b.appendChild(mk("p", "h2hx-n", "No se han enfrentado desde 2012.")); return; }
      L.forEach(function (x) {
        var r = mk("div", "h2hx-r"), dd = mk("span", "h2hx-d", fecha(x[0]));
        if (x[5]) dd.appendChild(mk("i", null, "Segunda"));
        r.appendChild(dd);
        var w = x[3] > x[4] ? "h" : x[3] < x[4] ? "a" : "";
        var hs = mk("span", "h2hx-h" + (w === "h" ? " win" : w ? " lost" : "")), as = mk("span", "h2hx-a" + (w === "a" ? " win" : w ? " lost" : ""));
        hs.appendChild(mk("span", "h2hx-n2", NOM[x[1]] || x[1])); var c1 = crest(x[1]); if (c1) hs.appendChild(c1);
        var c2 = crest(x[2]); if (c2) as.appendChild(c2); as.appendChild(mk("span", "h2hx-n2", NOM[x[2]] || x[2]));
        r.appendChild(hs);
        r.appendChild(mk("b", "h2hx-s", x[3] + " - " + x[4]));
        r.appendChild(as);
        b.appendChild(r);
      });
      b.appendChild(mk("p", "h2hx-f", "Datos guardados hasta el " + fecha(d.hasta)));
    });
    return b;
  }
  window.EduH2H = { box: box };
})();
