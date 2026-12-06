/* Golpes de Ayuda Pádel. Cada paso sale de lo que explica el jugador o entrenador
   en el vídeo enlazado (nada inventado). s/e = segundo de inicio y fin del tramo. */
window.AYUDA_GOLPES = [
  {
    id: "bandeja",
    nombre: "Bandeja",
    tipo: "Ataque",
    resumen: "Golpe de contención por encima de la cabeza para no perder la red.",
    video: {
      id: "5c52jcX5HQU",
      titulo: "Aprende con Paquito Navarro 2x02 - La Bandeja",
      canal: "DaleCandela TV",
      url: "https://www.youtube.com/watch?v=5c52jcX5HQU"
    },
    pasos: [
      { s: 82, e: 90, ok: true, t: "Arma arriba", d: "Pala alta, como si llevaras una bandeja en la mano." },
      { s: 159, e: 167, ok: true, t: "Entra por debajo", d: "Golpea la bola por abajo, «a las 6», no por el lado." },
      { s: 86, e: 95, ok: true, t: "Ponte la bufanda", d: "Acompaña hacia delante y termina como si te pusieras una bufanda." },
      { s: 58, e: 67, ok: false, t: "No aprietes de más", d: "Es un golpe de contención: el error típico es querer pegar fuerte." }
    ]
  }
];
window.AYUDA_PRONTO = ["Víbora", "Remate", "Volea", "Bajada de pared", "Calentamiento", "Diccionario"];
