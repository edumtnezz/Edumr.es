// Portada de Ayuda Pádel: pinta los golpes por grupos y los que vienen.
{
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const G = window.AYUDA_GOLPES || [];
  const grupos = window.AYUDA_GRUPOS || [...new Set(G.map((g) => g.tipo))];
  const tarjeta = (g) =>
    '<li><a class="golpe" href="/ayudapadel/' + esc(g.id) + '/">' +
      '<img src="https://i.ytimg.com/vi/' + esc(g.video.id) + '/mqdefault.jpg" alt="" width="132" height="96" loading="lazy">' +
      '<span class="gi"><span class="gt"><b>' + esc(g.nombre) + "</b>" + (g.mov ? '<span class="chip c3d">3D</span>' : "") + "</span>" +
      '<span class="gres">' + esc(g.resumen) + "</span>" +
      '<span class="gp">' + g.pasos.length + " claves · " + esc(g.video.canal) + "</span></span></a></li>";
  const el = document.getElementById("lista");
  if (el) el.innerHTML = grupos.map((t) => {
    const de = G.filter((g) => g.tipo === t);
    return de.length ? '<h3 class="ap-grupo">' + esc(t) + '</h3><ul class="golpes">' + de.map(tarjeta).join("") + "</ul>" : "";
  }).join("");
  const pr = document.getElementById("pronto");
  if (pr) pr.innerHTML = (window.AYUDA_PRONTO || []).map((x) => "<li>" + esc(x) + "</li>").join("");
}
