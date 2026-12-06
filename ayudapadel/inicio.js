// Portada de Ayuda Pádel: pinta los golpes que ya tienen ficha y los que vienen.
{
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const G = window.AYUDA_GOLPES || [];
  const ul = document.getElementById("golpes");
  if (ul) ul.innerHTML = G.map((g) =>
    '<li><a class="golpe" href="/ayudapadel/' + esc(g.id) + '/">' +
      '<img src="https://i.ytimg.com/vi/' + esc(g.video.id) + '/mqdefault.jpg" alt="" width="132" height="96" loading="lazy">' +
      '<span class="gi"><span class="gt"><b>' + esc(g.nombre) + '</b><span class="chip">' + esc(g.tipo) + '</span></span>' +
      '<span class="gd">' + esc(g.resumen) + '</span>' +
      '<span class="gp">' + g.pasos.length + ' pasos · ' + esc(g.video.canal) + '</span></span></a></li>').join("");
  const pr = document.getElementById("pronto");
  if (pr) pr.innerHTML = (window.AYUDA_PRONTO || []).map((x) => "<li>" + esc(x) + "</li>").join("");
}
