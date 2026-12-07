// Artículos propios (no son noticias): listas hechas SOLO con nuestros datos (valores, medias y partidos de Futmondo; estado del registro propio).
// Cada regla está escrita aquí y cada jugador sale con el dato que lo justifica. Si una lista queda vacía, no se pinta; si todas, no hay artículo.
// Las filas de jugador van como «@ id | Nombre | dato | motivo» y la web las pinta con su foto y enlace a la ficha.

import { cholloValido, medianasPos, mediaCalendario } from "./diario.mjs";

const M = (v) => (Math.abs(v) / 1e6).toFixed(1).replace(".", ",") + " M";
const dec = (v) => (Math.round(Number(v) * 10) / 10).toFixed(1).replace(".", ",");
// Fila: «@ id | Nombre | cifra grande | qué es la cifra | nota». El club, la media, los partidos y el valor los pone la web con el dato del momento.
const fila = (p, grande, pie, nota) => "@ " + p.id + " | " + String(p.name).replace(/\|/g, " ") + " | " + grande + " | " + pie + " | " + (nota || "-");
const euros = (v) => Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const alDia = (c7) => (c7 > 0 ? "+" : "−") + euros(c7 / 7) + " € al día de media";
const Cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const libre = (p) => !p.est || p.est === "apercibido"; // disponible para jugar
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

// «Retorno estimado: Principios de Diciembre.» → { txt: "principios de diciembre", ms } (día 5, 15 o 25 del mes, el próximo que toque).
// «Vuelta indefinida» → { txt: "sin fecha de vuelta", ms: Infinity }. Sin texto de retorno → null.
export function retorno(info, now = Date.now()) {
  const m = String(info || "").match(/Retorno estimado:\s*([^.]+)/i);
  if (!m) return null;
  const t = m[1].trim().toLowerCase();
  if (/indefinid/.test(t)) return { txt: "sin fecha de vuelta", ms: Infinity };
  const q = t.normalize("NFD").replace(/[̀-ͯ]/g, "").match(/(principios|mediados|finales) de ([a-z]+)/);
  if (!q) return null;
  const mes = MES.indexOf(q[2]);
  if (mes < 0) return null;
  const dia = q[1] === "principios" ? 5 : q[1] === "mediados" ? 15 : 25;
  const d0 = new Date(now), y = d0.getUTCFullYear();
  let ms = Date.UTC(y, mes, dia);
  if (ms < now - 45 * 86400000) ms = Date.UTC(y + 1, mes, dia); // un mes ya pasado hace tiempo es del año que viene
  return { txt: q[1] + " de " + q[2], ms };
}

const top = (arr, n) => arr.slice(0, n);
const item = (id, title, lead, secciones, nombres) => {
  const body = secciones.filter((s) => s.filas.length).map((s) => ["## " + s.titulo, s.nota, ...s.filas].filter(Boolean).join("\n")).join("\n");
  return body ? { id, title, lead, body, players: nombres.slice(0, 3) } : null;
};

// A vender: bajas largas (vuelven dentro de 4 semanas o más, o sin fecha) y sanos que han perdido 1 M o más en 7 días.
export function aVender(ps, jn, now = Date.now()) {
  const largas = ps.filter((p) => p.est === "lesionado" && p.value >= 2e6).map((p) => ({ p, r: retorno(p.estInfo, now) })).filter((x) => x.r && x.r.ms - now >= 28 * 86400000)
    .sort((a, b) => b.p.value - a.p.value);
  const caen = ps.filter((p) => libre(p) && p.value >= 3e6 && Number(p.chg7) <= -1e6).sort((a, b) => a.chg7 - b.chg7);
  const A = top(largas, 6), B = top(caen, 6);
  return item("artvender" + jn, "Jugadores a vender antes de la jornada " + jn, "Bajas largas y jugadores sanos que pierden valor.", [
    { titulo: "Baja larga", nota: "Lesionados que no vuelven hasta dentro de un mes o más.", filas: A.map((x) => fila(x.p, Cap(x.r.txt), "vuelta")) },
    { titulo: "Pierden valor", nota: "Disponibles, pero han bajado 1 M o más en 7 días.", filas: B.map((p) => fila(p, "−" + M(p.chg7), "en 7 días", alDia(p.chg7))) },
  ], A.map((x) => x.p.name).concat(B.map((p) => p.name)));
}

// A fichar (24/11/2026): «Vuelven» pasa a su propio artículo (no repetir datos). Aquí: en forma y subiendo, y la mejor relación puntos/precio
// entre 8 y 30 M (por debajo de 8 M ya está el chollo del día). `cambios` se mantiene en la firma por compatibilidad.
export function aFichar(ps, cambios, jn, now = Date.now()) {
  // Tope de 50 M: fichar a los más caros de la liga no es un consejo útil (Edu, 15/11/2026).
  const forma = ps.filter((p) => libre(p) && p.value < 50e6 && p.matches >= 5 && p.avg >= 7 && Number(p.chg7) >= 1e6).sort((a, b) => b.avg - a.avg);
  const B = top(forma, 6), ya = new Set(B.map((p) => p.id));
  const ppm = (p) => p.avg / (p.value / 1e6);
  const cp = ps.filter((p) => libre(p) && !ya.has(p.id) && p.value > 8e6 && p.value <= 30e6 && p.matches >= 6 && p.avg >= 6 && (p.prob || 0) >= 70 && !(Number(p.chg7) < 0)).sort((a, b) => ppm(b) - ppm(a));
  const C = top(cp, 5);
  return item("artfichar" + jn, "Jugadores a fichar antes de la jornada " + jn, "Los que rinden y suben de valor, y los que más puntos dan por lo que cuestan.", [
    { titulo: "En forma y subiendo", nota: "Por menos de 50 M, con media de 7 o más y 1 M o más de subida en 7 días.", filas: B.map((p) => fila(p, "+" + M(p.chg7), "en 7 días", alDia(p.chg7))) },
    { titulo: "Mejor calidad-precio (8 a 30 M)", nota: "Titulares (70 % o más de jugar) que no bajan de valor.", filas: C.map((p) => fila(p, (Math.round(ppm(p) * 100) / 100).toFixed(2).replace(".", ","), "puntos por millón")) },
  ], B.map((p) => p.name).concat(C.map((p) => p.name)));
}

// Clausulazos recomendables (a la derecha, los puntos totales: la media ya va en su recuadro): los tres disponibles con mejor media en cada franja de precio (6 partidos o más). Sin cláusulas de ninguna liga.
export function clausulazos(ps, jn) {
  const ok = ps.filter((p) => libre(p) && p.matches >= 6 && p.avg > 0);
  const franja = (min, max) => top(ok.filter((p) => p.value >= min && p.value < max).sort((a, b) => b.avg - a.avg || b.points - a.points), 3);
  const F = [["Hasta 5 M", 0, 5e6], ["De 5 a 15 M", 5e6, 15e6], ["De 15 a 30 M", 15e6, 30e6], ["Más de 30 M", 30e6, Infinity]].map(([t, a, b]) => ({ t, l: franja(a, b) }));
  return item("artclaus" + jn, "Clausulazos recomendables antes de la jornada " + jn, "Los que más rinden en cada franja de precio y están disponibles.",
    F.map((f) => ({ titulo: f.t, nota: "", filas: f.l.map((p) => fila(p, String(p.points || 0), "puntos")) })), F.flatMap((f) => f.l.map((p) => p.name)));
}

// Parón: tres por lista (Edu: «demasiada información»): quién puede volver, quién sigue de baja y quién sube y baja más de valor.
// `subidas` (opcional) = [{ p, serie:[valores por día], d0, d1 }]: los tres que más han subido desde que acabó la última jornada, con su gráfica.
export function paron(ps, jn, vuelta, now = Date.now(), subidas = null) {
  const les = ps.filter((p) => p.est === "lesionado" && p.value >= 3e6).map((p) => ({ p, r: retorno(p.estInfo, now) })).filter((x) => x.r);
  const llegan = les.filter((x) => x.r.ms <= vuelta + 10 * 86400000).sort((a, b) => b.p.value - a.p.value);
  const siguen = les.filter((x) => x.r.ms > vuelta + 10 * 86400000).sort((a, b) => b.p.value - a.p.value);
  const bajan = ps.filter((p) => Number(p.chg7) <= -5e5).sort((a, b) => a.chg7 - b.chg7);
  const A = top(llegan, 3), B = top(siguen, 3), D = top(bajan, 3), S = top(subidas || [], 3);
  const graf = (x) => "~ " + x.p.id + " | " + String(x.p.name).replace(/\|/g, " ") + " | " + x.serie.map((v) => Math.round(v)).join(",") + " | " + x.d0 + " | " + x.d1;
  return item("artparon" + jn, "Parón: repasa tu plantilla antes de la jornada " + jn, "Quién puede volver, quién sigue de baja y quién ha subido más sin partidos.", [
    { titulo: "Los que más han subido en el parón", nota: S.length ? "Valor de cada día, del " + S[0].d0 + " al " + S[0].d1 + "." : "", filas: S.map(graf) },
    { titulo: "Pueden volver para la jornada " + jn, nota: "Lesionados con vuelta prevista en estas fechas.", filas: A.map((x) => fila(x.p, Cap(x.r.txt), "vuelta")) },
    { titulo: "Siguen de baja", nota: "", filas: B.map((x) => fila(x.p, Cap(x.r.txt), "vuelta")) },
    { titulo: "Los que más bajan", nota: "Mayor bajada de valor en 7 días.", filas: D.map((p) => fila(p, "−" + M(p.chg7), "en 7 días", alDia(p.chg7))) },
  ], S.map((x) => x.p.name).concat(A.map((x) => x.p.name)));
}

// Los que más han subido entre dos días del historial propio de valores (vh.days = { "2026-11-10": { id: valor } }).
// Solo días con foto real y distinta de la del día anterior: una foto igual a la de ayer es la de antes de que Futmondo actualice
// (o un día repetido) y se salta, para que cada fecha lleve su valor de verdad. Hacen falta 4 días o más. Nada interpolado.
// El 2026-11-10 no se usa: al corregir el historial el 15/11 quedó con los valores del día 11.
export function subidasEntre(vh, ps, desde, hasta, n = 3) {
  const todos = Object.keys((vh && vh.days) || {}).filter((d) => d >= desde && d <= hasta && d !== "2026-11-10" && !(vh.copied || {})[d]).sort();
  const igual = (a, b) => ps.every((p) => vh.days[a][p.id] === vh.days[b][p.id]);
  const dias = todos.filter((d, k) => k === 0 || !igual(todos[k - 1], d));
  if (dias.length < 4) return [];
  const fmt = (d) => d.slice(8, 10) + "/" + d.slice(5, 7);
  return ps.map((p) => ({ p, serie: dias.map((d) => vh.days[d][p.id]).filter((v) => v > 0) })).filter((x) => x.serie.length === dias.length)
    .map((x) => Object.assign(x, { sube: x.serie[x.serie.length - 1] - x.serie[0], d0: fmt(dias[0]), d1: fmt(dias[dias.length - 1]) }))
    .filter((x) => x.sube > 0).sort((a, b) => b.sube - a.sube).slice(0, n);
}
// Día siguiente al lunes en que acabó la jornada anterior: el lunes igual o anterior a (primer partido − 7 días), más un día. «AAAA-MM-DD».
export function inicioParon(inicio) {
  const d = new Date(inicio - 7 * 86400000);
  const dow = (d.getUTCDay() + 6) % 7; // lunes = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dow + 1)).toISOString().slice(0, 10);
}

// Primer partido de la jornada («20/11» + «21:00», hora de Madrid) en milisegundos. null si no se puede leer.
export function inicioJornada(matches, now = Date.now()) {
  let min = null;
  for (const m of (matches || [])) {
    const d = String(m.date || "").match(/^(\d{1,2})\/(\d{1,2})$/), t = String(m.time || "").match(/^(\d{1,2}):(\d{2})$/);
    if (!d) continue;
    const y0 = new Date(now).getUTCFullYear();
    let ms = Date.UTC(y0, Number(d[2]) - 1, Number(d[1]), t ? Number(t[1]) - 1 : 11, t ? Number(t[2]) : 0); // hora de Madrid ≈ UTC+1 (vale para decidir días)
    if (ms < now - 180 * 86400000) ms = Date.UTC(y0 + 1, Number(d[2]) - 1, Number(d[1]), t ? Number(t[1]) - 1 : 11, t ? Number(t[2]) : 0);
    if (min == null || ms < min) min = ms;
  }
  return min;
}
// Hay parón si faltan 5 días o más para el primer partido (en una semana normal nunca pasa de 4: lunes → viernes).
export const esParon = (inicio, now = Date.now()) => inicio != null && inicio - now >= 5 * 86400000;

// Subidas y bajadas (16/11/2026): una edición por cada actualización real de valores de Futmondo, con id fijo «artmercado»
// (la nueva sustituye a la anterior; el aviso de Telegram de mercado lleva a ella). Solo el cambio de hoy de Futmondo (`change`).
const kEur = (v) => { const a = Math.abs(v); return a >= 1e6 ? (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, "").replace(".", ",") + " M" : Math.round(a / 1e3) + "k"; };
const pct = (p) => { const antes = p.value - p.change; return antes > 0 ? (p.change > 0 ? "+" : "−") + dec(Math.abs(p.change) / antes * 100) + " % sobre ayer" : "-"; };
export function subidasBajadas(ps, fecha, n = 10) {
  const ok = (ps || []).filter((p) => p && p.id != null && p.name && Number.isFinite(p.change) && Number.isFinite(p.value));
  const up = top(ok.filter((p) => p.change > 0).sort((a, b) => b.change - a.change), n);
  const down = top(ok.filter((p) => p.change < 0).sort((a, b) => a.change - b.change), n);
  return item("artmercado", "Subidas y bajadas del " + fecha, "Lo que ha cambiado Futmondo en la actualización de valores de hoy.", [
    { titulo: "Más suben", nota: "", filas: up.map((p) => fila(p, "+" + kEur(p.change), "hoy", pct(p))) },
    { titulo: "Más bajan", nota: "", filas: down.map((p) => fila(p, "−" + kEur(p.change), "hoy", pct(p))) },
  ], up.slice(0, 2).map((p) => p.name).concat(down.slice(0, 1).map((p) => p.name)));
}

// Chollo del día como artículo (20/11/2026): el MISMO jugador y las MISMAS reglas que el chollo de Inicio (`cholloValido`, de diario.mjs),
// con cada razón escrita con su dato real de Futmondo / FutbolFantasy. Id fijo «artchollo»: la edición del día sustituye a la anterior.
// Solo se escribe si el jugador elegido sigue cumpliendo el criterio.
const dec2 = (v) => (Math.round(Number(v) * 100) / 100).toFixed(2).replace(".", ",");
export function chollo(ps, pid, fecha, dif) {
  const med = medianasPos(ps);
  const c = (ps || []).find((p) => p && String(p.id) === String(pid));
  if (!c || !cholloValido(c, med, dif)) return null;
  const cand = ps.filter((p) => cholloValido(p, med, dif)).sort((a, b) => b.avg / b.value - a.avg / a.value);
  const ppm = (p) => p.avg / (p.value / 1e6);
  const f5 = (c.fitness || []).slice(-5).map((v) => Number(v) || 0);
  const con = f5.filter((v) => v > 0).length;
  const m = med[c.role];
  const chip = (rot, val, tono, det) => "= " + rot + " | " + val + " | " + tono + " | " + (det || "-");
  const razones = [
    chip("PRECIO", M(c.value), "az", euros(c.value) + " €"),
    chip("MEDIA", dec(c.avg), "ok", m ? "mediana de su puesto: " + dec(m) : ""),
    chip("PARTIDOS", String(c.matches), "mo", ""),
    chip("ÚLTIMOS 5", con + " de " + f5.length, "na", "partidos puntuando"),
    chip("DE JUGAR", Math.round(c.prob) + " %", "ok", ""),
    dif ? chip("CALENDARIO", dec(mediaCalendario(c, dif)) + " / 5", "az", "próximos 5 rivales: fácil") : "",
    chip("VALOR 7 DÍAS", Number(c.chg7) > 0 ? "+" + euros(c.chg7) + " €" : "Sin bajar", "ok", ""),
  ].filter(Boolean);
  const otros = top(cand.filter((p) => String(p.id) !== String(c.id)), 2);
  return item("artchollo", "Chollo del día " + fecha + ": " + c.name, "El que más media da por cada millón entre los jugadores baratos, sanos y titulares.", [
    { titulo: "Chollo del día", nota: "", filas: [fila(c, dec2(ppm(c)), "puntos por millón", "Media ÷ precio en millones")] },
    { titulo: "Por qué es el chollo", nota: "", filas: razones },
    { titulo: "Los siguientes de hoy", nota: "", filas: otros.map((p) => fila(p, dec2(ppm(p)), "puntos por millón")) },
  ], [c.name].concat(otros.map((p) => p.name)));
}


// Puntos de un partido (artículo «Puntos del X – Y (J13)»): los puntos de Futmondo de TODOS los jugadores de los dos equipos, ya publicados, en lista corta.
// pts = { id: puntos } de la jornada (solo los que Futmondo ya ha publicado). Un 0 es «no jugó» (misma regla que fitness), no se enseña.
// marcador = «0 - 1» o "" si no se conoce (no se inventa). Sin ningún jugador con puntos en alguno de los dos equipos: null.
// Línea de jugador: «+ Nombre | puntos» (la web las junta en dos columnas). `equipos` y `marcador` van también al aviso de Telegram.
export function puntosPartido(ps, pts, it, marcador) {
  const num = (p) => Number(pts && pts[p.id]);
  const juega = (p) => p && p.id && p.team && pts && pts[p.id] != null && Number.isFinite(num(p)) && num(p) !== 0;
  const club = (n) => (ps || []).filter((p) => juega(p) && p.team === n).sort((a, b) => num(b) - num(a) || b.value - a.value);
  const H = club(it.home), A = club(it.away);
  if (!H.length || !A.length) return null; // aún no están los dos equipos
  const sg = (v) => (v < 0 ? "−" + Math.abs(v) : String(v));
  const nm = (p) => String(p.name).replace(/\|/g, " ");
  const mejor = H.concat(A).sort((a, b) => num(b) - num(a))[0];
  const chips = [
    marcador ? "= MARCADOR | " + marcador + " | az | " + it.home + " – " + it.away : "",
    "= MEJOR | " + sg(num(mejor)) + " puntos | ok | " + mejor.name,
    it.prov ? "= PROVISIONAL | Sin cerrar en Futmondo | mo | Se corrigen solos" : "", // Futmondo no ha marcado el partido como terminado (ver matchpoints.mjs)
  ].filter(Boolean);
  const id = "artpuntos" + Number(it.j) + String(it.home + it.away).toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "").slice(0, 10);
  const a = item(id, "Puntos del " + it.home + " – " + it.away + " (J" + Number(it.j) + ")", (it.prov ? "Puntos PROVISIONALES: Futmondo no ha cerrado el partido y faltan sus últimos minutos. Se corrigen solos cuando los publique." : "Los puntos de Futmondo de los jugadores del partido."), [
    { titulo: "Resumen", nota: "", filas: chips },
    { titulo: it.home, nota: "", filas: H.map((p) => "+ " + nm(p) + " | " + sg(num(p))) },
    { titulo: it.away, nota: "", filas: A.map((p) => "+ " + nm(p) + " | " + sg(num(p))) },
  ], [mejor.name]);
  if (a) {
    a.top = [mejor].concat(H.concat(A).filter((p) => p !== mejor).sort((x, y) => num(y) - num(x))).slice(0, 3).map((p) => p.name + " " + sg(num(p)));
    a.equipos = [{ n: it.home, j: H.map((p) => nm(p) + " " + sg(num(p))) }, { n: it.away, j: A.map((p) => nm(p) + " " + sg(num(p))) }];
    a.marcador = marcador || "";
  }
  return a;
}

// ===================== Artículos nuevos (24/11/2026, pedidos por Edu) =====================
// Todos con datos reales: Futmondo (valor, media, puntos), registro propio de estados (Biwenger), cambios reales de FotMob y el calendario.
const chipL = (rot, val, tono, det) => "= " + String(rot).replace(/\|/g, " ").slice(0, 30) + " | " + String(val).slice(0, 30) + " | " + tono + " | " + (det ? String(det).replace(/\|/g, " ").slice(0, 60) : "-");
const sg = (v) => (v < 0 ? "−" + Math.abs(v) : String(v));
const fechaCorta = (ms) => new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit" }).format(new Date(ms));

// Vuelven: ya disponibles tras lesión o sanción (cambio real de los últimos 7 días) y lesionados con vuelta prevista para esta jornada.
export function vuelven(ps, cambios, jn, ini, now = Date.now()) {
  const porId = new Map(ps.map((p) => [String(p.id), p]));
  const visto = new Set();
  const ya = (cambios || []).filter((c) => c && c.a === "ok" && (c.de === "lesionado" || c.de === "sancionado") && now - c.at < 7 * 86400000)
    .sort((a, b) => b.at - a.at)
    .map((c) => ({ c, p: porId.get(String(c.id)) })).filter((x) => x.p && libre(x.p) && x.p.matches >= 3 && x.p.value >= 1e6 && !visto.has(x.p.id) && visto.add(x.p.id))
    .sort((a, b) => b.p.avg - a.p.avg);
  const fin = (ini || now) + 4 * 86400000;
  const pronto = ps.filter((p) => p.est === "lesionado" && p.value >= 2e6 && p.matches >= 3).map((p) => ({ p, r: retorno(p.estInfo, now) }))
    .filter((x) => x.r && x.r.ms !== Infinity && x.r.ms <= fin).sort((a, b) => b.p.avg - a.p.avg);
  const A = top(ya, 8), B = top(pronto, 6);
  return item("artvuelven" + jn, "Vuelven: disponibles para la jornada " + jn, "Los que ya han recibido el alta y los que pueden volver esta jornada.", [
    { titulo: "Ya disponibles", nota: "Han salido de lesión o sanción en los últimos 7 días.", filas: A.map((x) => fila(x.p, x.c.de === "sancionado" ? "Sanción" : "Lesión", "vuelve de", "Disponible desde el " + fechaCorta(x.c.at))) },
    { titulo: "Pueden volver esta jornada", nota: "Siguen lesionados, con vuelta prevista para estas fechas.", filas: B.map((x) => fila(x.p, Cap(x.r.txt), "vuelta prevista")) },
  ], A.map((x) => x.p.name).concat(B.map((x) => x.p.name)));
}

// Antes de la jornada: cuándo se cierran la Quiniela, la Porra y la Puja, partidos fáciles y difíciles (calendario de dificultad),
// sancionados y apercibidos. porra = /porra (partidos de Madrid y Barça), puja = /puja, dif = /dificultad.
const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const cuando = (ms) => { const d = new Date(ms); const pt = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d); const g = (t) => (pt.find((x) => x.type === t) || {}).value || ""; const wd = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Madrid" })).getDay(); return DIAS[wd] + " " + g("day") + "/" + g("month") + " " + g("hour") + ":" + g("minute"); };
export function previa(ps, jr, jn, porra, puja, dif) {
  const ms = (jr && jr.matches || []).filter((m) => !m.aplazado);
  if (!ms.length) return null;
  const primero = ms[0];
  const cierre = [chipL("QUINIELA", primero.day + " " + primero.date + " " + primero.time, "az", "Cada partido se cierra al empezar")];
  (porra && porra.matches || []).filter((m) => m && !m.started && m.utcDate && Number(m.matchday) === jn).forEach((m) => cierre.push(chipL("PORRA " + (m.label || ""), cuando(Date.parse(m.utcDate)), "mo", String(m.home || "").replace(/ (CF|FC|SAD)$/, "") + " – " + String(m.away || "").replace(/^(RC|FC) /, ""))));
  if (puja && puja.puja && puja.puja.player) cierre.push(chipL("PUJA", puja.puja.player, "na", "Cierra el martes a las 22:00"));
  else if (puja && puja.nextWindow) cierre.push(chipL("PUJA", cuando(puja.nextWindow), "na", "Se abre la próxima subasta"));
  const partidos = ms.map((m) => "- " + m.day + " " + m.date + " " + (m.tbc ? "hora por confirmar" : m.time) + " · **" + m.home + "** – **" + m.away + "**");
  // Rival de esta jornada de cada equipo (nivel 1 fácil … 5 difícil, de nuestro calendario de dificultad)
  const eq = (dif && Array.isArray(dif.equipos) ? dif.equipos : []).filter((e) => e && e.celdas && e.celdas[0] && e.celdas[0].nivel != null && Number((dif.jornadas || [])[0]) === jn);
  const facil = eq.filter((e) => e.celdas[0].nivel <= 2).sort((a, b) => a.celdas[0].nivel - b.celdas[0].nivel || (b.celdas[0].casa ? 1 : 0) - (a.celdas[0].casa ? 1 : 0)).slice(0, 6)
    .map((e) => chipL(e.team, "Rival fácil · " + e.celdas[0].nivel + "/5", "ok", (e.celdas[0].casa ? "En casa ante " : "Fuera ante ") + e.celdas[0].rival));
  const dificil = eq.filter((e) => e.celdas[0].nivel >= 4).sort((a, b) => b.celdas[0].nivel - a.celdas[0].nivel).slice(0, 6)
    .map((e) => chipL(e.team, "Rival difícil · " + e.celdas[0].nivel + "/5", "na", (e.celdas[0].casa ? "En casa ante " : "Fuera ante ") + e.celdas[0].rival));
  const sanc = ps.filter((p) => p.est === "sancionado" && p.matches >= 3).sort((a, b) => b.avg - a.avg).slice(0, 8);
  const aperc = ps.filter((p) => p.est === "apercibido" && p.matches >= 5 && p.avg >= 5).sort((a, b) => b.avg - a.avg).slice(0, 6);
  return item("artprevia" + jn, "Antes de la jornada " + jn + ": Puja, Quiniela y Porra", "Lo que tienes que dejar hecho antes de que empiece la jornada.", [
    { titulo: "Cuándo se cierra", nota: "", filas: cierre },
    { titulo: "Partidos de la jornada " + jn, nota: "", filas: partidos },
    { titulo: "Equipos con rival fácil", nota: "Según nuestro calendario de dificultad.", filas: facil },
    { titulo: "Equipos con rival difícil", nota: "", filas: dificil },
    { titulo: "Sancionados", nota: "No juegan esta jornada.", filas: sanc.map((p) => fila(p, "No juega", "sancionado")) },
    { titulo: "Apercibidos", nota: "Una amarilla más y se pierden el siguiente partido.", filas: aperc.map((p) => fila(p, "A una", "amarilla de la sanción")) },
  ], sanc.map((p) => p.name));
}

// Recordatorio de Quiniela y Porra (06/12/2026, pedido de Edu): para que no se olvide hacerlas antes de que empiece la jornada.
// Solo datos reales de la jornada: primer partido (la Quiniela se cierra partido a partido al empezar) y partidos de Madrid/Barça de la Porra.
export function juegos(jr, jn, porra) {
  const ms = (jr && jr.matches || []).filter((m) => m && !m.aplazado && m.date);
  if (!ms.length) return null;
  const primero = ms.slice().sort((a, b) => (inicioJornada([a]) || 0) - (inicioJornada([b]) || 0))[0];
  const pm = (porra && porra.matches || []).filter((m) => m && !m.started && m.utcDate && Number(m.matchday) === jn).sort((a, b) => Date.parse(a.utcDate) - Date.parse(b.utcDate));
  const nom = (m) => String(m.home || "").replace(/ (CF|FC|SAD)$/, "") + " – " + String(m.away || "").replace(/^(RC|FC) /, "");
  return item("artjuegos" + jn, "Quiniela y Porra de la jornada " + jn + ": toca hacerlas", "Haz tus pronósticos antes de que empiece la jornada.", [
    { titulo: "La Quiniela", nota: "Los " + ms.length + " partidos de la jornada. Cada partido se cierra cuando empieza.", filas: [chipL("EMPIEZA", primero.day + " " + primero.date + " " + (primero.tbc ? "hora por confirmar" : primero.time), "az", String(primero.home || "") + " – " + String(primero.away || ""))] },
    { titulo: "La Porra", nota: "Resultado exacto de Madrid y Barça. Se puede cambiar hasta que empieza el partido.", filas: pm.map((m) => chipL(m.label || "PORRA", cuando(Date.parse(m.utcDate)), "mo", nom(m))) },
  ], []);
}

// Riesgo de suplente: titulares a los que su entrenador cambia casi siempre (cambios reales de FotMob) y su recambio habitual.
// subs = /sustituciones → jugadores; casar(nombre, club) → jugador de Futmondo o null (si hay duda, no se empareja).
export function riesgoSuplente(ps, subs, jn, casar) {
  const L = (subs || []).filter((o) => o && o.tit >= 5 && o.sale / o.tit >= 0.7).map((o) => ({ o, p: casar(o.n, o.team) })).filter((x) => x.p && libre(x.p))
    .sort((a, b) => b.o.sale / b.o.tit - a.o.sale / a.o.tit || a.o.min - b.o.min).slice(0, 8);
  const R = (subs || []).filter((o) => o && o.rev && o.rev.k >= 3).map((o) => ({ o, p: casar(o.rev.n, o.team), t: casar(o.n, o.team) })).filter((x) => x.p && libre(x.p))
    .sort((a, b) => b.o.rev.k - a.o.rev.k).slice(0, 6);
  return item("artsuplente" + jn, "Riesgo de suplente: quién sustituye a quién", "Titulares a los que cambian casi siempre y el jugador que suele entrar por ellos.", [
    { titulo: "Les cambian casi siempre", nota: "Juegan de inicio, pero no suelen acabar el partido: pierden minutos y puntos.", filas: L.map((x) => fila(x.p, x.o.sale + " de " + x.o.tit, "partidos le cambian", "Sale en el minuto " + x.o.min + " de media" + (x.o.rev ? " · entra " + x.o.rev.n : ""))) },
    { titulo: "Su recambio habitual", nota: "Entran casi siempre por el mismo titular.", filas: R.map((x) => fila(x.p, x.o.rev.k + " veces", "entra por " + String(x.t ? x.t.name : x.o.n).split(" ").slice(-1)[0], "-")) },
  ], L.map((x) => x.p.name));
}

// Rachas: equipos (resultados reales de la temporada, FotMob) y jugadores (sus últimos 3 partidos con puntos publicados por Futmondo; 0 = no jugó).
export function rachas(ps, equipos, jn) {
  const ult = (p) => (p.fitness || []).slice(-3).map((v) => Number(v) || 0);
  const bien = (equipos || []).filter((t) => t.w >= 3 || t.u >= 5).sort((a, b) => b.w - a.w || b.u - a.u).slice(0, 6)
    .map((t) => chipL(t.team, t.w >= 3 ? t.w + " victorias seguidas" : t.u + " sin perder", "ok", ""));
  const mal = (equipos || []).filter((t) => t.l >= 3 || t.sg >= 5).sort((a, b) => b.l - a.l || b.sg - a.sg).slice(0, 6)
    .map((t) => chipL(t.team, t.l >= 3 ? t.l + " derrotas seguidas" : t.sg + " sin ganar", "na", ""));
  const calientes = ps.filter((p) => libre(p) && p.matches >= 5 && ult(p).length === 3 && ult(p).every((v) => v >= 7))
    .sort((a, b) => ult(b).reduce((x, y) => x + y, 0) - ult(a).reduce((x, y) => x + y, 0)).slice(0, 8);
  const frios = ps.filter((p) => libre(p) && p.value >= 8e6 && p.matches >= 6 && p.avg >= 5 && ult(p).length === 3 && ult(p).every((v) => v !== 0 && v <= 2))
    .sort((a, b) => b.value - a.value).slice(0, 6);
  return item("artrachas" + jn, "Rachas: quién llega en forma a la jornada " + jn, "Equipos y jugadores en buena y en mala racha.", [
    { titulo: "Jugadores en racha", nota: "7 puntos o más en cada uno de sus últimos 3 partidos.", filas: calientes.map((p) => fila(p, ult(p).map(sg).join(" · "), "últimos 3", "-")) },
    { titulo: "Equipos en racha", nota: "", filas: bien },
    { titulo: "Jugadores en mala racha", nota: "Buena media, pero 2 puntos o menos en cada uno de sus últimos 3 partidos.", filas: frios.map((p) => fila(p, ult(p).map(sg).join(" · "), "últimos 3", "-")) },
    { titulo: "Equipos en crisis", nota: "", filas: mal },
  ], calientes.map((p) => p.name));
}

// Resumen de la jornada: once ideal con los puntos que ha publicado Futmondo, MVP, lo mejor barato, decepciones y puntos por equipo.
// pts = { id: puntos } de esa jornada (solo publicados; 0 = no jugó).
const FORMS_R = [[3, 4, 3], [3, 5, 2], [4, 4, 2], [4, 3, 3], [5, 3, 2], [5, 4, 1], [4, 5, 1]];
export function onceIdeal(ps, pts) {
  const v = (p) => Number(pts[p.id]);
  const c = ps.filter((p) => pts[p.id] != null && v(p) > 0).sort((a, b) => v(b) - v(a) || b.value - a.value);
  let mejor = null;
  for (const f of FORMS_R) {
    const out = [];
    for (const [pos, n] of [["portero", 1], ["defensa", f[0]], ["centrocampista", f[1]], ["delantero", f[2]]]) {
      let k = 0;
      for (const p of c) { if (k >= n) break; if (out.includes(p) || (p.role !== pos && p.role2 !== pos)) continue; out.push(p); k++; }
      if (k < n) { out.length = 0; break; }
    }
    if (out.length !== 11) continue;
    const t = out.reduce((a, p) => a + v(p), 0);
    if (!mejor || t > mejor.t) mejor = { xi: out, f, t };
  }
  return mejor;
}
export function resumenJornada(ps, pts, j) {
  if (!pts) return null;
  const v = (p) => Number(pts[p.id]);
  const jug = ps.filter((p) => pts[p.id] != null && Number.isFinite(v(p)) && v(p) !== 0);
  if (jug.length < 150) return null; // jornada incompleta
  const I = onceIdeal(ps, pts);
  const mvp = jug.slice().sort((a, b) => v(b) - v(a))[0];
  const baratos = jug.filter((p) => p.value <= 5e6).sort((a, b) => v(b) - v(a)).slice(0, 5);
  const decep = jug.filter((p) => p.value >= 15e6 && v(p) <= 2).sort((a, b) => v(a) - v(b) || b.value - a.value).slice(0, 6);
  const porEq = {};
  jug.forEach((p) => { porEq[p.team] = (porEq[p.team] || 0) + v(p); });
  const eqs = Object.entries(porEq).sort((a, b) => b[1] - a[1]);
  const secs = [{ titulo: "MVP", nota: "", filas: [chipL("MVP", sg(v(mvp)) + " puntos", "ok", mvp.name), chipL("JUGARON", String(jug.length), "az", "jugadores con puntos")] }];
  if (I) {
    const ids = I.xi.map((p) => String(p.id));
    const total = I.xi.reduce((a, p) => a + p.value, 0), media = I.xi.reduce((a, p) => a + p.avg, 0) / 11;
    secs.push({ titulo: "Once ideal de la jornada", nota: "Once ideal · " + I.f.join("-") + " · total " + M(total) + " · media del once " + dec(media) + " · puntos en la jornada " + I.t,
      filas: ["# once | " + ids.join(",") + " | ideal | " + I.f.join("-") + " | " + I.xi.map((p) => String(Math.min(99, Math.round(v(p))))).join(";")] });
  }
  secs.push(
    { titulo: "Lo mejor por menos de 5 M", nota: "", filas: baratos.map((p) => fila(p, sg(v(p)), "puntos en la J" + j)) },
    { titulo: "Decepciones", nota: "Valen 15 M o más y jugaron, pero hicieron 2 puntos o menos.", filas: decep.map((p) => fila(p, sg(v(p)), "puntos en la J" + j)) },
    { titulo: "Equipos que más puntos dieron", nota: "Suma de los puntos de sus jugadores.", filas: eqs.slice(0, 3).map(([t, n]) => chipL(t, sg(n) + " puntos", "ok", "")) },
    { titulo: "Equipos que menos puntos dieron", nota: "", filas: eqs.slice(-3).reverse().map(([t, n]) => chipL(t, sg(n) + " puntos", "na", "")) },
  );
  return item("artresumen" + j, "Resumen de la jornada " + j + ": lo mejor y lo peor", "Once ideal, MVP, chollos y decepciones con los puntos de Futmondo.", secs, [mvp.name]);
}

// ───── Artículos diarios de días de partido (05/12/2026, pedido de Edu: «artículos todos los días, entre partidos y entre semanas») ─────
// «Hoy juegan» (por la mañana) y «Lo mejor del día» (cuando acaban los partidos y Futmondo ya ha publicado sus puntos).
// Solo datos de Futmondo (media, valor, puntos), nuestro registro de estados y el calendario. Sin dato, no se pinta.
const CLUBS = [["ala", /alaves/], ["esp", /espanyol|espanol/], ["fcb", /barc/], ["ath", /athletic|bilbao/], ["atm", /atleti|atletico/], ["rma", /real madrid/], ["bet", /betis/], ["rso", /sociedad/], ["cel", /celta/],
  ["dep", /coruna|depor/], ["ray", /rayo/], ["get", /getafe/], ["elc", /elche/], ["osa", /osasuna/], ["vil", /villarreal/], ["val", /valencia/], ["sev", /sevilla/], ["lev", /levante/], ["mal", /malaga/], ["rac", /racing|santander/]];
export function clubK(n) {
  const s = String(n || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const c = CLUBS.find(([, r]) => r.test(s));
  return c ? c[0] : s;
}
const DIA_LARGO = { Lun: "lunes", Mar: "martes", "Mié": "miércoles", Mie: "miércoles", Jue: "jueves", Vie: "viernes", "Sáb": "sábado", Sab: "sábado", Dom: "domingo" };
const finalizado = (m) => !!(m && m.live && m.live.state === "final");
// Partidos de un día (dd = «5/12», como los da /jornada). Aplazados fuera.
export function partidosDelDia(jr, dd) {
  return ((jr && jr.matches) || []).filter((m) => m && !m.aplazado && m.date === dd);
}
const idDia = (t, dd) => t + dd.split("/").map((x) => x.padStart(2, "0")).reverse().join("");

// Hoy juegan: partidos del día, bajas, dudas, apercibidos y los de mejor media que juegan seguro.
export function hoyJuegan(ps, jr, dd) {
  const ms = partidosDelDia(jr, dd);
  if (!ms.length || ms.every(finalizado)) return null;
  const clubs = new Set(); ms.forEach((m) => { clubs.add(clubK(m.home)); clubs.add(clubK(m.away)); });
  const hoy = ps.filter((p) => clubs.has(clubK(p.team)));
  const dia = DIA_LARGO[ms[0].day] || "";
  const partidos = ms.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).map((m) => "- " + (m.tbc ? "hora por confirmar" : m.time) + " · **" + m.home + "** – **" + m.away + "**");
  const bajas = hoy.filter((p) => (p.est === "lesionado" || p.est === "sancionado") && p.matches >= 5 && p.avg >= 4).sort((a, b) => b.avg - a.avg).slice(0, 8);
  const dudas = hoy.filter((p) => p.est === "duda" && p.matches >= 5 && p.avg >= 5).sort((a, b) => b.avg - a.avg).slice(0, 5);
  const aperc = hoy.filter((p) => p.est === "apercibido" && p.matches >= 5 && p.avg >= 5).sort((a, b) => b.avg - a.avg).slice(0, 6);
  const mejores = hoy.filter((p) => libre(p) && p.matches >= 6 && (p.prob || 0) >= 85).sort((a, b) => b.avg - a.avg).slice(0, 5);
  return item(idDia("arthoy", dd), "Hoy " + (dia ? dia + " " : "") + dd + ": " + ms.length + (ms.length === 1 ? " partido" : " partidos") + " de LaLiga", "Partidos, bajas y los jugadores a seguir hoy.", [
    // Orden pedido por Edu (07/12/2026): primero los 5 mejores que juegan hoy, luego bajas, dudas, apercibidos y al final los partidos
    { titulo: "Los mejores que juegan hoy", nota: "Mejor media entre los que tienen 85 % o más de probabilidad de jugar.", filas: mejores.map((p) => fila(p, dec(p.avg), "de media", p.prob + " % de jugar")) },
    { titulo: "Bajas de hoy", nota: "No juegan: lesionados y sancionados con media de 4 o más.", filas: bajas.map((p) => fila(p, p.est === "sancionado" ? "Sancionado" : "Baja", "no juega hoy")) },
    { titulo: "Dudas", nota: "Su estado dice duda: pueden no jugar.", filas: dudas.map((p) => fila(p, "Duda", "estado")) },
    { titulo: "Apercibidos que juegan hoy", nota: "Una amarilla más y se pierden el siguiente partido.", filas: aperc.map((p) => fila(p, "A una amarilla", "de sanción")) },
    { titulo: "Partidos de hoy", nota: "", filas: partidos },
  ], mejores.map((p) => p.name));
}

// Lo mejor del día: jugadores de los equipos que jugaron ese día con los puntos que Futmondo ya ha publicado.
// Devuelve null si ese día no hay partidos terminados, undefined si aún faltan puntos (se reintenta).
export function loMejorDelDia(ps, pts, jr, dd) {
  const ms = partidosDelDia(jr, dd);
  if (!ms.length || !ms.every(finalizado) || !pts) return null;
  const clubs = new Set(); ms.forEach((m) => { clubs.add(clubK(m.home)); clubs.add(clubK(m.away)); });
  const v = (p) => Number(pts[p.id]);
  const jug = ps.filter((p) => clubs.has(clubK(p.team)) && pts[p.id] != null && Number.isFinite(v(p)) && v(p) !== 0);
  // ¿Futmondo ha publicado ya los puntos de todos los equipos de ese día? (si no, el dato sería de otro partido o estaría incompleto)
  const conPuntos = new Set(jug.map((p) => clubK(p.team)));
  if ([...clubs].some((c) => !conPuntos.has(c) || jug.filter((p) => clubK(p.team) === c).length < 8)) return undefined;
  const dia = DIA_LARGO[ms[0].day] || "";
  const sgn = (n) => (n < 0 ? "−" + Math.abs(n) : String(n));
  const mejores = jug.slice().sort((a, b) => v(b) - v(a) || b.value - a.value).slice(0, 5);
  const baratos = jug.filter((p) => p.value <= 5e6 && !mejores.includes(p)).sort((a, b) => v(b) - v(a)).slice(0, 4);
  const decep = jug.filter((p) => p.value >= 15e6 && v(p) <= 2).sort((a, b) => v(a) - v(b) || b.value - a.value).slice(0, 5);
  return item(idDia("artdiares", dd), "Lo mejor del " + (dia ? dia + " " : "") + dd + ": los que más puntuaron", "Los mejores, los chollos y las decepciones del día con los puntos de Futmondo.", [
    { titulo: "Los mejores del día", nota: "", filas: mejores.map((p) => fila(p, sgn(v(p)), "puntos")) },
    { titulo: "Lo mejor por menos de 5 M", nota: "", filas: baratos.map((p) => fila(p, sgn(v(p)), "puntos")) },
    { titulo: "Decepciones", nota: "Valen 15 M o más y jugaron, pero hicieron 2 puntos o menos.", filas: decep.map((p) => fila(p, sgn(v(p)), "puntos")) },
  ], mejores.map((p) => p.name));
}
