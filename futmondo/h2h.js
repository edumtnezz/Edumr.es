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
  function css() {
    if (document.getElementById("h2hx-css")) return;
    var s = document.createElement("style"); s.id = "h2hx-css";
    s.textContent = ".h2hx{margin:14px 12px 6px;padding:12px 14px;border:1px solid rgba(127,127,127,.22);border-radius:14px}" +
      ".h2hx-t{margin:0 0 8px;font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.65;text-align:center}" +
      ".h2hx-r{display:grid;grid-template-columns:74px minmax(0,1fr) 44px minmax(0,1fr);align-items:center;gap:6px;padding:6px 0;font-size:.84rem}" +
      ".h2hx-r+.h2hx-r{border-top:1px solid rgba(127,127,127,.18)}" +
      ".h2hx-d{font-size:.7rem;line-height:1.15;opacity:.7;font-variant-numeric:tabular-nums}.h2hx-d i{display:block;font-style:normal;font-weight:700}" +
      ".h2hx-h,.h2hx-a{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.h2hx-h{text-align:right}" +
      ".h2hx-s{text-align:center;font-weight:800;font-variant-numeric:tabular-nums}.h2hx .win{font-weight:800}.h2hx .lost{opacity:.6}" +
      ".h2hx-n{margin:0;text-align:center;font-size:.8rem;opacity:.7}.h2hx-f{margin:8px 0 0;text-align:center;font-size:.68rem;opacity:.55}";
    document.head.appendChild(s);
  }
  function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function fecha(iso) { var p = iso.split("-"); return +p[2] + "/" + +p[1] + "/" + p[0]; }
  function box(home, away) {
    css();
    var b = mk("section", "h2hx");
    b.appendChild(mk("h3", "h2hx-t", "Últimos enfrentamientos"));
    var T = window.EduTeams; if (!T) return b;
    var h = T.canon(home), a = T.canon(away);
    load().then(function (d) {
      if (!d || !d.p) { b.appendChild(mk("p", "h2hx-n", "Sin datos ahora mismo.")); return; }
      var k = [h, a].sort().join("|"), L = d.p[k];
      if (!L || !L.length) { b.appendChild(mk("p", "h2hx-n", "No se han enfrentado desde 2012.")); return; }
      L.forEach(function (x) {
        var r = mk("div", "h2hx-r"), dd = mk("span", "h2hx-d", fecha(x[0]));
        if (x[5]) dd.appendChild(mk("i", null, "Segunda"));
        r.appendChild(dd);
        var w = x[3] > x[4] ? "h" : x[3] < x[4] ? "a" : "";
        r.appendChild(mk("span", "h2hx-h" + (w === "h" ? " win" : w ? " lost" : ""), NOM[x[1]] || x[1]));
        r.appendChild(mk("b", "h2hx-s", x[3] + " - " + x[4]));
        r.appendChild(mk("span", "h2hx-a" + (w === "a" ? " win" : w ? " lost" : ""), NOM[x[2]] || x[2]));
        b.appendChild(r);
      });
      b.appendChild(mk("p", "h2hx-f", "Datos guardados hasta el " + fecha(d.hasta)));
    });
    return b;
  }
  window.EduH2H = { box: box };
})();
