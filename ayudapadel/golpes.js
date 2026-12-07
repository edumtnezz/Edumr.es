/* Golpes de Ayuda Pádel. Cada paso sale de lo que explica el jugador en el vídeo enlazado
   (transcripción del propio vídeo; nada inventado). s/e = segundo de inicio y fin del tramo.
   f = fotogramas del movimiento 3D (mov) que enseña ese paso; un paso sin f se ve en vídeo. */
(() => {
  const DC = "DaleCandela TV";
  const v = (id, titulo) => ({ id, titulo, canal: DC, url: "https://www.youtube.com/watch?v=" + id });

  window.AYUDA_GRUPOS = ["Por arriba", "En la red", "Con la pared", "Desde el fondo"];

  window.AYUDA_GOLPES = [
    {
      id: "bandeja", nombre: "Bandeja", tipo: "Por arriba",
      resumen: "Golpe de contención por encima de la cabeza para no perder la red.",
      video: v("5c52jcX5HQU", "Aprende con Paquito Navarro 2x02 - La Bandeja"),
      // Tramo a cámara lenta 158,30–160,10 s (36 fotogramas cada 0,05 s, pala marcada en cada uno). impacto = fotograma del golpe.
      mov: { url: "/ayudapadel/mov/bandeja.json", impacto: 27 },
      pasos: [
        { s: 82, e: 90, f: [0, 12], ok: true, t: "Arma arriba", d: "Pala alta, como si llevaras una bandeja en la mano." },
        { s: 159, e: 167, f: [12, 27], ok: true, t: "Entra por debajo", d: "Golpea la bola por abajo, «a las 6», no por el lado." },
        { s: 86, e: 95, f: [27, 35], ok: true, t: "Ponte la bufanda", d: "Acompaña hacia delante y termina como si te pusieras una bufanda." },
        { s: 58, e: 67, ok: false, t: "No aprietes de más", d: "Es un golpe de contención: el error típico es querer pegar fuerte." }
      ]
    },
    {
      id: "vibora", nombre: "Víbora", tipo: "Por arriba",
      resumen: "Como la bandeja, pero entrando por el lado y con más velocidad.",
      video: v("5c52jcX5HQU", "Aprende con Paquito Navarro 2x02 - La Bandeja"),
      // Tramo de la víbora 183,80–186,70 s (30 fotogramas cada 0,1 s, pala marcada en cada uno). impacto = entre 185,8 y 185,9 s.
      mov: { url: "/ayudapadel/mov/vibora.json", impacto: 20.5 },
      pasos: [
        { s: 100, e: 115, f: [0, 9], ok: true, t: "Cuándo", d: "La bola te queda algo más fácil y quieres apretar, pero no da para rematar." },
        { s: 108, e: 123, f: [9, 19], ok: true, t: "Entra por el lado", d: "Coge la bola «a las tres», por el lado. La bandeja va por abajo." },
        { s: 115, e: 130, f: [19, 23], ok: true, t: "Más punching", d: "Algo más de velocidad para complicar al rival." },
        { s: 165, e: 180, f: [23, 29], ok: true, t: "La misma bufanda", d: "Termina igual que la bandeja: hacia delante, como poniéndote una bufanda." }
      ]
    },
    {
      id: "remate-x3", nombre: "Remate por 3", tipo: "Por arriba",
      resumen: "Remate liftado para sacar la bola por la valla lateral.",
      video: v("fZwK34WBwAs", "Aprende con Paquito Navarro 1x02 - Sacarla por tres"),
      // Golpe con bola 143,90–145,50 s (17 fotogramas cada 0,10 s).
      mov: { url: "/ayudapadel/mov/remate-x3.json", impacto: 14 },
      pasos: [
        { s: 21, e: 38, f: [0, 7], ok: true, t: "Como un segundo saque", d: "Abre un poco la cara de la pala, como para liftar: un segundo saque de tenis." },
        { s: 38, e: 55, f: [7, 14], ok: true, t: "De lado, bola cayendo", d: "Ponte de lado y pégale cuando cae, para que coja efecto y salga hacia arriba." },
        { s: 55, e: 72, f: [14, 16], ok: true, t: "Bote en la esquina", d: "Según dónde estés, que bote más o menos en el primer vértice de la pista." }
      ]
    },
    {
      id: "remate-x4", nombre: "Remate para que vuelva", tipo: "Por arriba",
      resumen: "Smash liftado que sube por encima de tu cabeza y vuelve a tu campo.",
      video: v("mIXqa0CHjEI", "¿Cómo pego el SMASH para traerlo a mi campo? | Aprende con Paquito Navarro 5x03"),
      pasos: [
        { s: 8, e: 26, ok: true, t: "Como un por 3", d: "Remate liftado, pero buscando que suba y pase por encima de tu cabeza." },
        { s: 26, e: 46, ok: true, t: "Bote cerca de la pared", d: "Que bote de la línea hacia atrás, cuanto más pegado al cristal mejor." },
        { s: 120, e: 138, ok: true, t: "Si estás cerca", d: "Desde delante, que bote antes en el otro campo para que suba lo más alto posible." },
        { s: 135, e: 155, ok: true, t: "Si el globo es profundo", d: "Apura y que bote lo más atrás posible, cerca de la pared, con fuerza y efecto." }
      ]
    },
    {
      id: "smash-plano", nombre: "Smash plano", tipo: "Por arriba",
      resumen: "Remate con la cara plana para la bola que te queda regalada.",
      video: v("r-hV6MmiImQ", "Aprende con Paquito Navarro 2x04 - Smash Plano"),
      // Plano frontal del remate 93,90–95,40 s (16 fotogramas cada 0,1 s, pala marcada en cada uno). impacto = 94,52 s.
      mov: { url: "/ayudapadel/mov/smash-plano.json", impacto: 6.2 },
      pasos: [
        { s: 30, e: 50, f: [0, 5], ok: true, t: "Cara plana", d: "La pala neutra, plana; no la cierres como en el remate liftado." },
        { s: 46, e: 62, f: [5, 8], ok: true, t: "Lo más arriba posible", d: "Agarra la bola en el punto más alto que puedas." },
        { s: 55, e: 75, f: [8, 15], ok: true, t: "Que pique pronto", d: "Si bota pronto, el rebote la levanta mucho más." },
        { s: 102, e: 118, ok: true, t: "Cuándo", d: "Cuando la bola te queda casi regalada y cerca: viaja y vuelve más rápido." }
      ]
    },
    {
      id: "volea-derecha", nombre: "Volea de derecha", tipo: "En la red",
      resumen: "Gesto corto, de lado y siempre delante.",
      video: v("ra7jixjtRTM", "Aprende con Paquito Navarro 1x04 - Volea de derecha"),
      // Plano frontal fijo 78,20–79,30 s (12 fotogramas cada 0,1 s, pala marcada en cada uno). impacto = 79,15 s.
      mov: { url: "/ayudapadel/mov/volea-derecha.json", impacto: 9.5 },
      pasos: [
        { s: 53, e: 61, f: [0, 6], ok: true, t: "Preparación cortita", d: "Prepara corto y de lado, con los hombros delante." },
        { s: 21, e: 29, f: [6, 10], ok: true, t: "Siempre delante", d: "Golpea la bola siempre bien delante del cuerpo." },
        { s: 61, e: 72, f: [10, 11], ok: true, t: "Movimiento corto", d: "Aprovecha la velocidad que trae la bola del rival." }
      ]
    },
    {
      id: "volea-reves", nombre: "Volea de revés", tipo: "En la red",
      resumen: "El golpe que más se complica la gente y es de los más sencillos.",
      video: v("wOZVyw9Si-Y", "Aprende con Paquito Navarro 1x05 - Volea de revés"),
      pasos: [
        { s: 27, e: 41, ok: true, t: "Corto y delante", d: "Un gesto muy corto y golpear bien delante." },
        { s: 41, e: 50, ok: false, t: "Sin llevar la pala atrás", d: "El error típico: llevarse la pala atrás e intentar apretar de más." },
        { s: 48, e: 57, ok: true, t: "Prepara y dirige", d: "Prepárate, golpea delante y dirige la bola. Con eso basta." }
      ]
    },
    {
      id: "dejada", nombre: "Dejada", tipo: "En la red",
      resumen: "Golpe de recurso para cortar el ritmo cuando los rivales están atrás.",
      video: v("2tm56C1wpgE", "Aprende con Paquito Navarro 2x01 - La Dejada"),
      pasos: [
        { s: 50, e: 68, ok: false, t: "No con bola cortada", d: "Si viene cortada desde el fondo, se queda pegada en la pala y no avanza." },
        { s: 68, e: 85, ok: true, t: "Corta, delante y seca", d: "Golpe cortito y seco que para la bola. Mejor si viene liftada." },
        { s: 103, e: 121, ok: true, t: "Cuándo", d: "Con los rivales en el fondo o en una jugada rápida, para cortar el ritmo." },
        { s: 113, e: 128, ok: true, t: "Cara al cielo", d: "Abre la pala hacia arriba y golpe seco, como un hachazo a la leña." }
      ]
    },
    {
      id: "bajada-de-pared", nombre: "Bajada de pared", tipo: "Con la pared",
      resumen: "La cuchilla: atacar la bola que sale del cristal de fondo.",
      video: v("coAQA3A1-ak", "Aprende con Paquito Navarro 1x06 - La Cuchilla - Bajada de pared"),
      pasos: [
        { s: 32, e: 52, ok: true, t: "Colócate con las piernas", d: "Agachado y con pasitos pequeños para ajustarte a la altura de la bola." },
        { s: 52, e: 64, ok: true, t: "Cógela arriba", d: "Lo más arriba posible, como un remate: más margen para mandarla al otro campo." },
        { s: 62, e: 80, ok: true, t: "Ponte la bufanda", d: "Continúa hacia delante para que vaya recta y bote al final del otro campo." },
        { s: 78, e: 94, ok: true, t: "Todo junto", d: "Te ajustas, la coges arriba y te pones la bufanda. Si falla una, no entra." }
      ]
    },
    {
      id: "salida-de-pared", nombre: "Salida de pared", tipo: "Con la pared",
      resumen: "Salida de pared a los costados, al estilo de la bandeja.",
      video: v("VV2wwj2poS8", "Aprende con Paquito Navarro 3x01 - Salida de Pared"),
      pasos: [
        { s: 42, e: 62, ok: true, t: "De lado y arriba", d: "Como en la cuchilla: de lado y la bola lo más arriba posible." },
        { s: 65, e: 85, ok: true, t: "Cara abierta, hacia delante", d: "Abre la pala como en una bandeja y llévate la bola hacia delante, al costado." },
        { s: 102, e: 122, ok: true, t: "Codo a 90 grados", d: "Con el codo en ángulo recto controlas mejor la dirección; con el brazo estirado se descontrola." },
        { s: 183, e: 200, ok: true, t: "Hacia el drive", d: "Para mandarla a la derecha del jugador de drive: déjala entrar un poco más y gira más los hombros." }
      ]
    },
    {
      id: "contrapared", nombre: "Contrapared", tipo: "Con la pared",
      resumen: "Golpe de recurso contra tu propio cristal para sacar un globo.",
      video: v("Pq8WYo8R_y0", "Aprende con Paquito Navarro 2x03 - La Contrapared"),
      pasos: [
        { s: 33, e: 50, ok: true, t: "Que toque arriba", d: "La bola tiene que tocar el cristal lo más arriba posible." },
        { s: 48, e: 68, ok: true, t: "Sin miedo", d: "Si toca el cristal por encima de tu cabeza, no corres ningún peligro." },
        { s: 70, e: 88, ok: true, t: "Abre un poco la pala", d: "Plana sale recta y es peligroso; algo abierta, la bola sube." },
        { s: 93, e: 113, ok: true, t: "Solo como recurso", d: "Cuando la bola se te pasa o bota en la lateral y se te va a quedar muerta." }
      ]
    },
    {
      id: "saque", nombre: "Saque", tipo: "Desde el fondo",
      resumen: "Sacar bien para tener la iniciativa del punto.",
      video: { id: "ZvCFtO0kYJI", titulo: "APRENDE el SAQUE de PÁDEL - Tutorial Sacar Perfecto con Álex Ruiz", canal: "PadelForAll", url: "https://www.youtube.com/watch?v=ZvCFtO0kYJI" },
      // Saque de Álex Ruiz grabado de frente, 269,3–270,8 s (16 fotogramas cada 0,1 s, pala marcada).
      // En el vídeo saca con la izquierda: el 3D lo enseña en espejo, como un diestro.
      mov: { url: "/ayudapadel/mov/saque.json", impacto: 14, bola: "bote", espejo: true },
      pasos: [
        { s: 87, e: 107, f: [0, 4], ok: true, t: "Colócate", d: "En diagonal hacia donde vas a sacar, semiflexionado y con los pies algo abiertos." },
        { s: 102, e: 122, f: [4, 8], ok: true, t: "Bola delante", d: "Ni muy cerca ni muy lejos del cuerpo; por debajo de la cintura, pero cerca de ella." },
        { s: 142, e: 160, f: [8, 14], ok: true, t: "Bota y pasa el peso", d: "Bota la bola y pasa el peso de atrás hacia delante para darle velocidad." },
        { s: 183, e: 200, f: [13, 15], ok: true, t: "Córtala", d: "Mejor cortada que plana: bota poco y lleva velocidad." },
        { s: 206, e: 226, ok: true, t: "Échale atrás", d: "Busca una zona en la que el rival tenga que echarse atrás: no te coge los pies y llegas a la red." },
        { s: 318, e: 338, ok: false, t: "No la dejes caer", d: "Bótala: si solo la dejas caer, el saque pierde energía." }
      ]
    },
    {
      id: "globo", nombre: "Globo", tipo: "Desde el fondo",
      resumen: "El golpe más sencillo del pádel, según Paquito.",
      video: v("2JQhy3PjydQ", "Aprende con Paquito Navarro 2x05 - El Globo"),
      pasos: [
        { s: 31, e: 50, ok: true, t: "Abre la cara", d: "La pala mirando al cielo y un movimiento de abajo arriba." },
        { s: 47, e: 66, ok: true, t: "Agáchate", d: "Tirado de pie no hay control: agáchate, busca el equilibrio y sube la pala." },
        { s: 71, e: 90, ok: true, t: "Cuándo", d: "Por debajo de la cintura, sigue por abajo; de la cintura a los hombros, globo." },
        { s: 120, e: 140, ok: true, t: "Globo muy alto", d: "Contra un gran pegador, uno bien alto y profundo le corta el ritmo. Mira el viento." }
      ]
    },
    {
      id: "chiquita", nombre: "Chiquita", tipo: "Desde el fondo",
      resumen: "Golpe neutro al pie del rival para coger ventaja en el punto.",
      video: v("InpcFWMGyLw", "Aprende con Paquito Navarro 3x02 - La Chiquita"),
      pasos: [
        { s: 53, e: 72, ok: true, t: "Al pie del rival", d: "Que caiga por debajo de la red, al pie, para que tenga que levantarla." },
        { s: 78, e: 98, ok: true, t: "Agachado y sin avisar", d: "Flexiona bien y que no se note si vas a tirar globo o chiquita." },
        { s: 145, e: 163, ok: true, t: "Toquecito suave", d: "Cara de la pala abierta y un toque suave hacia delante." },
        { s: 150, e: 168, ok: true, t: "Y sube", d: "Da 3 o 4 pasos hacia delante para atacar la siguiente bola." }
      ]
    },
    {
      id: "resto", nombre: "Posición al resto", tipo: "Desde el fondo",
      resumen: "Dónde colocarte para restar según dónde saca el rival.",
      video: v("ecxScgj7Rzs", "Aprende con Paquito Navarro 1x03 - Posición al resto en Pádel"),
      pasos: [
        { s: 26, e: 39, ok: true, t: "1 m y 1 m", d: "Más o menos a 1 m de la línea de fondo y a 1 m de la pared lateral." },
        { s: 39, e: 57, ok: true, t: "Mira al que saca", d: "Si el sacador se abre, pégate más a la pared: probablemente saque allí." },
        { s: 57, e: 72, ok: true, t: "Si saca hacia la T", d: "Si se va hacia la T, da medio paso hacia la T y tendrás las dos opciones." }
      ]
    }
  ];
  window.AYUDA_PRONTO = [];
})();
