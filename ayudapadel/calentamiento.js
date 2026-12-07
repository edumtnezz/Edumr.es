// Calentamiento de Ayuda Pádel: las 4 fases y su orden son las de Padel Addict («La importancia de un buen
// calentamiento»); los ejemplos de desplazamientos y de golpes con pala, de Vitónica (Emilio Suárez Baena).
// Ninguna de las dos fuentes da minutos por fase: solo «unos 10 minutos» en total (Padel Addict).
{
  const PA = "https://www.padeladdict.com/importancia-buen-calentamiento/";
  const VI = "https://www.vitonica.com/entrenamiento/el-calentamiento-en-el-padel";
  const FASES = [
    { t: "Movilidad", d: "Sin pala. Mueve tobillos, rodillas, cadera, hombros y muñecas, y trota suave con desplazamientos laterales, de espaldas y en zigzag.", i: "mov" },
    { t: "Estiramientos en movimiento", d: "Con tu peso o una goma, sin pararte. Antes de jugar, nada de estiramientos quietos.", i: "est" },
    { t: "Saltos", d: "Unos 10 saltos rápidos hacia delante, arriba y a los lados, alternando pies y sin apoyar el talón. De pequeños a grandes.", i: "sal" },
    { t: "Con pala", d: "De menos a más: voleas de derecha y de revés en la red, luego atrás a por bandejas y, al final, remates.", i: "pal" }
  ];
  const ICO = {
    mov: '<circle cx="24" cy="24" r="14"/><path d="M24 10a14 14 0 0 1 14 14"/><path d="M38 24l-4-4m4 4l4-4"/>',
    est: '<path d="M10 38l10-10 8 4 10-16"/><circle cx="38" cy="12" r="3"/>',
    sal: '<path d="M8 38h32"/><path d="M14 30q4-14 10 0q4-14 10 0"/>',
    pal: '<ellipse cx="20" cy="18" rx="9" ry="11" transform="rotate(-30 20 18)"/><path d="M26 27l10 12"/><circle cx="36" cy="12" r="3.5"/>'
  };
  document.getElementById("cal").innerHTML = FASES.map((f, k) =>
    '<li class="cal-f"><svg viewBox="0 0 48 48" aria-hidden="true">' + ICO[f.i] + '</svg><div><span class="cal-n">FASE ' + (k + 1) + "</span><b>" + f.t + "</b><p>" + f.d + "</p></div></li>").join("");
  document.getElementById("fuentes").innerHTML = 'Fases y orden: <a href="' + PA + '" target="_blank" rel="noopener">Padel Addict</a>. Ejemplos de desplazamientos y golpes: <a href="' + VI + '" target="_blank" rel="noopener">Vitónica</a>. Ninguna da minutos por fase, solo unos 10 en total.';
}
