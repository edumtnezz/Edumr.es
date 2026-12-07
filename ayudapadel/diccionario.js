// Diccionario de Ayuda Pádel. Cada definición sale de una fuente real (resumida con palabras propias):
// PN = lo que explica Paquito Navarro en el vídeo de la ficha; PA = glosario de Padel Addict; EP = vocabulario de Esprit Padel Shop.
{
  const F = {
    PA: { n: "Padel Addict", u: "https://www.padeladdict.com/conoces-palabras-expresiones-mas-usadas-padel/" },
    EP: { n: "Esprit Padel Shop", u: "https://esprit-padel-shop.com/en-ae/blogs/blog-informations-padel/vocabulaire-padel-devenez-incollable-sur-tous-les-termes-du-jeu" },
    PN: { n: "Paquito Navarro (vídeo de la ficha)" }
  };
  const D = [
    ["Australiana", "Al sacar, el compañero del que saca se queda en su lado de la pista, vaya donde vaya el saque.", "PA"],
    ["Bajada de pared", "Atacar la bola que sale del cristal de fondo: colocarse, cogerla arriba y acompañar hacia delante. También se llama cuchilla.", "PN", "bajada-de-pared"],
    ["Bandeja", "Golpe de contención por encima de la cabeza para no perder la red.", "PN", "bandeja"],
    ["Chiquita", "Bola suave que cae al pie del rival, por debajo de la red, para que tenga que levantarla.", "PN", "chiquita"],
    ["Contrapared", "Golpe hacia arriba contra tu propio cristal para que la bola vuelva al otro campo.", "PA", "contrapared"],
    ["Dejada", "Golpe de recurso, corto y seco, para cortar el ritmo del rival.", "PN", "dejada"],
    ["Dormilona", "Dejada que muere junto a la red, casi sin bote, después de un remate del rival.", "PA"],
    ["Empuñadura continental", "La forma más habitual de coger la pala: vale para casi todos los golpes sin cambiarla.", "PA"],
    ["Ganar / perder la red", "Ganarla es subir a volear tras hacer retroceder al rival; perderla, tener que irte atrás.", "PA"],
    ["Globo", "Golpe de abajo arriba que manda la bola al fondo para que los rivales retrocedan.", "PA", "globo"],
    ["Grip / overgrip", "El grip es el puño de la pala; el overgrip, la cinta que se pone encima para agarrar mejor.", "PA"],
    ["Let", "Se repite el punto por una causa del reglamento, por ejemplo si cae un objeto en la pista.", "PA"],
    ["Nevera", "Jugar casi todas las bolas a un mismo rival para que su compañero se enfríe.", "PA"],
    ["Por 3", "Bola que bota en el otro campo, pega en el cristal y sale por encima de la valla lateral.", "PA", "remate-x3"],
    ["Por 4", "Bola que sale por encima de la valla del fondo: el punto se acaba ahí.", "PA", "remate-x4"],
    ["Punto de oro", "Con 40-40, el siguiente punto gana el juego y la pareja que resta elige quién lo saca.", "PA"],
    ["Punto dulce", "La zona de la pala con la que la bola sale más limpia.", "PA"],
    ["Rosco", "Forma coloquial de decir que un set acabó 6-0.", "PA"],
    ["Salida de pared", "Atacar la bola que sale de tu cristal: de lado, cogiéndola arriba y, a los costados, con la cara abierta como en una bandeja.", "PN", "salida-de-pared"],
    ["Salir por la puerta", "Salir de la pista a por una bola que se ha ido por el lateral y devolverla para seguir el punto.", "PA"],
    ["Smash", "Remate plano y fuerte.", "PA", "smash-plano"],
    ["Tie-break", "Desempate a 6-6 en juegos: gana quien llega antes a 7 puntos con 2 de diferencia.", "PA"],
    ["Víbora", "Como la bandeja, pero entrando a la bola por el lado y con más velocidad.", "PN", "vibora"],
    ["Volea", "Golpe antes de que la bola bote, normalmente en la red.", "EP", "volea-derecha"],
    ["Willy", "Golpear la bola por debajo de las piernas, de espaldas a la red.", "PA"]
  ];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const G = Object.fromEntries((window.AYUDA_GOLPES || []).map((g) => [g.id, g]));
  const sin = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const dl = document.getElementById("dic"), q = document.getElementById("q");
  function pinta() {
    const f = sin(q.value.trim());
    const v = D.filter(([t, d]) => !f || sin(t + " " + d).includes(f));
    dl.innerHTML = v.length ? v.map(([t, d, fu, id]) =>
      '<div class="dic-e"><dt>' + esc(t) + "</dt><dd>" + esc(d) +
      (id && G[id] ? ' <a class="dic-ir" href="/ayudapadel/' + esc(id) + '/">Ver ' + esc(G[id].nombre.toLowerCase()) + " →</a>" : "") + "</dd></div>").join("")
      : '<p class="dic-nada">No está en el diccionario.</p>';
  }
  q.addEventListener("input", pinta);
  pinta();
  document.getElementById("fuentes").innerHTML = "Definiciones resumidas de: lo que explica Paquito Navarro en los vídeos de cada ficha, " +
    '<a href="' + F.PA.u + '" target="_blank" rel="noopener">Padel Addict</a> y <a href="' + F.EP.u + '" target="_blank" rel="noopener">Esprit Padel Shop</a>.';
}
