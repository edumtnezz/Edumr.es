// Historial de La Porra (07/12/2026, pedido de Edu).
// Problema: un partido terminado solo pasaba al historial el lunes a las 23:59 y el historial dejaba la
// jornada anterior (J14 con la J15 ya jugada). Ahora cada partido terminado entra en cuanto acaba.

const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/\b(fc|cf|rc|ud|sd|cd|rcd|ca|real|club|de|la|el)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim()
  .replace(/^barca$/, "barcelona");

export function mismoClubPorra(a, b) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x === y) return true;
  // «Real Madrid» se queda en «madrid»: no debe confundirse con «Atlético de Madrid»
  if (/\batletico\b/.test(x) !== /\batletico\b/.test(y)) return false;
  const tx = x.split(" "), ty = y.split(" ");
  const [corto, largo] = tx.length <= ty.length ? [tx, ty] : [ty, tx];
  return corto.every((t) => largo.includes(t));
}

// Todos los partidos de liga ya terminados (con resultado), sin repetir (Madrid–Barça sale en las dos listas).
// No depende de si siguen «en plazo» en la pestaña La porra: eso solo decide qué se ve ahí, no qué cuenta.
export function partidosPasados(lists) {
  const visto = new Set();
  const out = [];
  [].concat((lists && lists.rm) || [], (lists && lists.barca) || []).forEach((f) => {
    if (!f || !f.result) return;
    const k = f.matchId || (f.home + "|" + f.away + "|" + String(f.utcDate || "").slice(0, 10));
    if (visto.has(k)) return;
    visto.add(k);
    out.push(f);
  });
  return out;
}

// Jornada de un partido archivado: la guardada, la de su matchId o, si es de los antiguos sin matchId,
// la del partido de ese mismo día con los mismos clubes.
export function jornadaDeArchivo(h, lists) {
  if (h && h.matchday) return h.matchday;
  const todos = [].concat((lists && lists.rm) || [], (lists && lists.barca) || []);
  if (h && h.matchId) {
    const f = todos.find((x) => x && x.matchId === h.matchId && x.matchday);
    if (f) return f.matchday;
  }
  const dia = String((h && h.utcDate) || "").slice(0, 10);
  if (!dia) return null;
  const f = todos.find((x) => x && x.matchday && String(x.utcDate || "").slice(0, 10) === dia && mismoClubPorra(x.home, h.home) && mismoClubPorra(x.away, h.away));
  return f ? f.matchday : null;
}
