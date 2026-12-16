// Copa del Rey 2026/27: partidos de los equipos de LaLiga con su fecha y hora oficial (hora peninsular), copiados
// de las notas de horarios de la RFEF (16/12/2026). Futmondo no trae la Copa y football-data gratis tampoco.
// Ronda nueva = añadir sus partidos aquí desde la nota oficial de la RFEF (solo los de equipos de Primera).
// 1ª eliminatoria: rfef.es/es/noticias/56-eliminatorias-emplazadas-para-vivir-la-fiesta-de-la-copa
// 2ª eliminatoria: rfef.es/es/noticias/establecidos-los-dias-horarios-y-canales-de-la-segunda-eliminatoria-de-copa
// Dieciseisavos: rfef.es/es/noticias/fechas-horarios-y-televisiones-de-los-dieciseisavos-de-copa
export const COPA = [
  ["2026-10-27 19:00", "Espanyol"], ["2026-10-27 19:00", "Elche"], ["2026-10-27 21:00", "Villarreal"], ["2026-10-27 21:00", "Rayo Vallecano"], ["2026-10-27 21:00", "Málaga"],
  ["2026-10-28 19:00", "Alavés"], ["2026-10-28 19:00", "Levante"], ["2026-10-28 21:00", "Betis"], ["2026-10-28 21:00", "Celta"], ["2026-10-28 21:00", "Valencia"],
  ["2026-10-29 19:00", "Getafe"], ["2026-10-29 19:00", "Osasuna"], ["2026-10-29 21:00", "Athletic"], ["2026-10-29 21:00", "Sevilla"], ["2026-10-29 21:00", "Racing"], ["2026-10-29 21:00", "Deportivo"],
  ["2026-12-01 19:00", "Racing"], ["2026-12-01 19:00", "Levante"], ["2026-12-01 21:00", "Alavés"], ["2026-12-01 21:00", "Rayo Vallecano"], ["2026-12-01 21:00", "Elche"], ["2026-12-01 21:00", "Betis"], ["2026-12-01 21:00", "Athletic"],
  ["2026-12-02 19:00", "Deportivo"], ["2026-12-02 21:00", "Villarreal"], ["2026-12-02 21:00", "Celta"],
  ["2026-12-03 18:00", "Sevilla"], ["2026-12-03 19:00", "Getafe"], ["2026-12-03 21:00", "Osasuna"], ["2026-12-03 21:00", "Málaga"], ["2026-12-03 21:00", "Valencia"],
  ["2026-12-15 19:00", "Betis"], ["2026-12-15 19:00", "Málaga"], ["2026-12-15 21:00", "Villarreal"], ["2026-12-15 21:00", "Barcelona"], ["2026-12-15 21:00", "Sevilla"],
  ["2026-12-16 19:00", "Alavés"], ["2026-12-16 19:00", "Real Sociedad"], ["2026-12-16 21:00", "Deportivo"], ["2026-12-16 21:00", "Atlético"], ["2026-12-16 21:00", "Osasuna"], ["2026-12-16 21:00", "Valencia"],
  ["2026-12-17 21:00", "Athletic"], ["2026-12-17 21:00", "Real Madrid"],
];
// Hora peninsular de invierno (UTC+1) → milisegundos
export const copaMs = (s) => Date.parse(s.replace(" ", "T") + ":00+01:00");
