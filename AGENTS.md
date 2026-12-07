# AGENTS.md — web edumr.es (toda la web: Guía Fantasy, Pádel y más)

## Mapa de la web (una sola web, un solo repo)
| Sección | Dirección | Código | Reglas |
|---|---|---|---|
| Web principal (Inicio y Proyectos) | `/`, `/proyectos/` | `index.html`, `proyectos/`, `site.css`, `site.js`, `theme-init.js`, `fonts/` | PARTE C |
| Guía Fantasy / Futmondo (con Quiniela, Porra y La Puja) | `/fantasy/` (es el Inicio de la Guía; pestañas, fichas y partidos en `/fantasy/guiafantasy/…`) | `fantasy/`, `functions/fantasy/`, `functions/api/laquiniela/`, `functions/_lib/` (menos `palas*.mjs`), `cron/`, `puja-do/`, `tests/` (menos `palas.test.mjs`) | PARTE A |
| Pádel (comparador de palas) | `/padel/` | `padel/`, `functions/api/palas/`, `functions/_lib/palas.mjs` y `palas-tiendas.mjs`, `scripts/palas/`, `tests/palas.test.mjs`, `.github/workflows/palas-catalogo.yml` | PARTE B |
| Ayuda Pádel (técnica con vídeos) | `/ayudapadel/` | `ayudapadel/`, `tests/ayudapadel.test.mjs` | PARTE D |
| JassTrack | `/jasstrack/` | `jasstrack/` | PARTE C |
| TrackerEdu | `/trackeredu/` | `trackeredu/` | PARTE C |
| EduDownloader | `/edudownloader/` | `edudownloader/` | PARTE C |

Compartido por todas: `functions/_middleware.js`, `_redirects`, `_headers`, `wrangler.toml`, `build.sh`, `.github/workflows/deploy.yml`, `scripts/` (menos `scripts/palas/`).

El detalle de cada sección está en CLAUDE.md (misma estructura: PARTE 0 general, A Guía Fantasy, B Pádel, C otras).

# PARTE 0 — GENERAL (vale para toda la web)

## Cómo trabajo aquí
- Se despliega con un push a `main` (GitHub Action, ver "Despliegue automático"). `deploy.ps1` queda solo como plan B manual desde el PC (wrangler fijado a `4.131.1`; no subir esa versión).
- Ya **no** hay que subir el `?v=N` a mano: en el despliegue, `scripts/version-assets.mjs` pone la versión de cada CSS/JS según el contenido del archivo (si el archivo cambia, cambia la URL; si no, se queda igual). Puedes seguir editando el HTML sin tocar los números.
- Antes de subir: `node --check` de los JS tocados y `node --test tests/*.test.mjs`.

## REGLA IMPORTANTE: fallos visuales → captura real
Siempre que el usuario reporte un error/fallo, ANTES de tocar nada, hacer una **captura real de la web con Chrome headless** y mirarla, y volver a capturar despues del arreglo para confirmar.

Desde una sesión en la nube (sin el PC de Edu) hacer la captura con el navegador disponible (Chrome o el integrado), a ~390 px de ancho; el script de abajo es solo para el PC de Edu.

Script de captura (PC de Edu, Windows):
```
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu `
  --hide-scrollbars --window-size=1400,900 --virtual-time-budget=7000 `
  --screenshot="C:\Users\PC\AppData\Local\Temp\opencode\porra\shot.png" "<URL>"
```
Luego leer el PNG con la herramienta Read.

Para ver estilos/posiciones calculadas (depurar huecos, etc.) usar el CDP:
`node C:\Users\PC\AppData\Local\Temp\opencode\porra\cdp.js "<URL>"` (imprime padding/index del appbar, etc.).

## 🚫 REGLA GRAVE: NO INVENTAR NADA (pedida por Edu)
- Nunca inventar datos, cifras, pesos, rangos ni explicaciones. Todo dato sale de una fuente real (Futmondo, FutbolFantasy, football-data…). Si no hay dato, NO se muestra o se dice "sin datos".
- Si una fórmula necesita parámetros arbitrarios (pesos, bonus, rangos), no usarlos; si no hay más remedio, decirlo claramente al usuario, nunca presentarlos como si fueran datos.
- Al explicar algo, decir honestamente qué se verificó y qué no.

## Reglas para continuar el trabajo (plan B con otro asistente)
- Después de cada tarea importante, actualiza ESTADO.md.
- Nunca inventes datos: todo dato debe salir de una fuente real (webs, APIs); si no hay dato, no lo inventes.
- Comprueba y revisa las cosas tú mismo (entrar en la web, usar las APIs, comparar datos) en vez de pedirme datos que ya puedes consultar.

## Mapa rápido
- Pádel (sección aparte, 30/11/2026, en /padel/): `padel/` + `functions/api/palas/` + `functions/_lib/palas.mjs`. Reglas y datos en CLAUDE.md → PARTE B «Pádel». No toca /fantasy.
- Web principal: `index.html`, `proyectos/`, `site.css`, `site.js`, `theme-init.js`, `fonts/`.
- Guía Fantasy: `fantasy/index.html` es el Inicio y vive en `/fantasy/` (sin selector desde el 06/12/2026; nunca enlazar `/fantasy/guiafantasy/inicio`, que redirige). Juegos: `fantasy/quiniela/`, `fantasy/porra/`, `fantasy/lapuja/` (se abren desde el menú de arriba de la Guía).
- CSS compartido de los juegos: `fantasy/quiniela/quiniela.css`.
- Tema claro/oscuro compartido: `fantasy/theme.js` (clave `theme` en localStorage; por defecto CLARO).
- Backend: `functions/api/laquiniela/[[path]].js` (KV namespace PORRA `4f99553a34954704b9786bbb14ca74c5`).
- Pujas: estado en un **Durable Object** (Worker aparte `puja-do/` → `edumr-puja`), enlazado desde el `wrangler.toml` de Pages con binding `PUJA` (clase `PujaRoom`, `script_name="edumr-puja"`). El estado atómico evita perder pujas.
  - Para redesplegar el DO: `cd puja-do; $env:CLOUDFLARE_ACCOUNT_ID="9d0e362ef9848559e9e7b5ff1416bc6f"; npx wrangler@4.131.1 deploy`.
  - Si el binding no existe, la Function cae al KV antiguo (`puja:current`, `puja:history`).
- Los ids/credenciales de Futmondo y de la API están como secretos en Cloudflare Pages.

## Despliegue automático (NUEVO)
- Al hacer push a `main`, un **GitHub Action** (`.github/workflows/deploy.yml`) publica sola la web (Pages) y el Worker (`puja-do`). Usa `build.sh` para armar `dist`.
- Secretos del repo: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.
- Ya NO hace falta `deploy.ps1` (ni el PC). Cualquier push despliega.
- **Después de publicar**, el Action corre `scripts/smoke.mjs` (8 páginas + 4 APIs). Si la web se queda en blanco, sin datos o una API cae, el despliegue sale en rojo. Antes de dar algo por bueno, mira además con captura real a 390 px.
- **Visitas**: `fantasy/vista.js` (sin cookies) → `/api/laquiniela/vista` → KV `st:v1:<día>` → `/fantasy/stats/` (noindex). Una visita por página y sesión.

# PARTE A — GUÍA FANTASY / FUTMONDO (`/fantasy/`)

## 🔔 Avisos de Telegram (31/10/2026) — `cron/src/avisos.js`
- Cron propio **cada minuto** (`* * * * *` en `cron/wrangler.toml`, rama en `cron/src/index.js`; posible porque Edu contrató el plan de pago de Cloudflare el 01/11/2026). Bot de Telegram solo para avisos.
- Secreto en Cloudflare (Worker `edumr-cron` → Settings → Variables y secretos, tipo *Secret*): `TELEGRAM_BOT_TOKEN`. El token NUNCA va en el chat ni en el repo. El chat de Edu se descubre solo: el primer chat privado que escribe `/start` al bot queda guardado (opcional: secreto `TELEGRAM_CHAT_ID`). Sin token no hace nada.
- Estado en KV `PORRA`, clave `tg:avisos:v1` (solo escribe cuando manda o cambia algo, para no gastar escrituras de KV).
- Qué avisa (solo lo NUEVO): 📰/🔔/⭐ TODAS las noticias nuevas (⭐ nombran a un jugador de Con Permisoo, 🔔 lesión/sanción/duda/titularidad, regex `KW`); ✅ alineación confirmada de TODOS los partidos con los dos onces (⭐ marca a sus jugadores y lista los suyos que no están); 🔄 once probable actualizado (quién entra y sale en cada equipo, de `/api/laquiniela/alineaciones-estado` + `/api/laquiniela/probables`, comparando el once guardado en `st.pr`); 🔄 cambios en sus jugadores (% de jugar de FutbolFantasy y estado de Futmondo).
- Cadencia rápida sin gastar KV: lee directo de la fuente (noticias y once confirmado cada minuto; once probable cada minuto si el partido es en menos de 3 h, cada 5 min si es en menos de 24 h, cada 15 min hasta 72 h; plantilla cada 15 min; precios cada 10 min) (`noticias-rapido`, `probables?home&away`, `alineaciones-confirmadas?run=1&fresh=1`, que no usan caché ni escriben KV). Once probable: partidos de las próximas 72 h. Once confirmado: solo si un partido empieza en [−20 min, +2 h 30]. Plantilla (`mios`) cada 15 min; lista de partidos (`ko`) cada hora. Solo de día (08:00–24:00 Madrid).
- Su plantilla sale de `/api/laquiniela/mios` (`getMios`): Futmondo solo da el dueño en la ficha de cada jugador (1 llamada c/u) y la Function aguanta ~50, así que se resuelven 34 por pasada rotando y el dueño se guarda en KV `fm:owners:v1`. Devuelve `cover {total, known}` para saber si la plantilla está completa (31/10: 91 jugadores con dueño humano; `clausulas` solo resolvía 43).
- Formato avisos: precios en una línea por jugador (🟢▲ +X / 🔻🔴 −X, como Comuniate); once probable con 🟢 ENTRA / 🔴 SALE / 🟡 % (≥15 pts) + posición (POR/DEF/MED/DEL), hora del partido y de actualización; escudos de football-data (200 px) en un mensaje con fotos + detalle en otro (si Telegram rechaza las fotos, todo como texto). La miniatura del aviso de mercado es la imagen fija `img/mercado-subidas-bajadas.jpg` (og:image puesto por `functions/fantasy/guiafantasy/mercado.js`). Noticias: título + resumen breve (entradilla) + "Más información:" + enlace a la web.
- Precios: cuando cambian los valores de Futmondo (`mercado`, campo `change`) manda top 5 subidas y top 5 bajadas (mín. 6 h entre avisos; de noche espera a las 08:00).
- Fotos: la función `functions/fantasy/guiafantasy/noticias/[[slug]].js` pone foto/título/resumen de la noticia en la vista previa del enlace a la web (og:*, leídos de FutbolFantasy; si falla sirve la web normal).
- Estilo: titulares en mayúsculas con emoji al principio (BAJA / SANCIÓN / DUDA / TITULAR / ÚLTIMA HORA, ONCE CONFIRMADO, ONCE PROBABLE ACTUALIZADO, MERCADO EN MOVIMIENTO, TUS JUGADORES CAMBIAN); la primera línea es la que se ve en la lista de chats. Todo dato sale de la fuente, nada inventado.
- Noticias de varias fuentes (01/11/2026): FutbolFantasy + Comuniate (`/noticias/comunio`, "HACE X MINUTOS") + Jornada Perfecta (home, solo trae el día) en `getNoticiasMulti` (`noticias` y `noticias-rapido`). Sin historias repetidas: `sameStory`/`sameTok` (≥2 palabras clave compartidas y el 40 % de las del título más corto, sin contar equipos ni palabras genéricas; solo entre fuentes DISTINTAS); gana la que sale antes. Probado con 13 pares reales de titulares. En los avisos el historial de 12 h está en el estado (`st.nt`). Se filtran las de otros juegos (Comunio, Biwenger, Mister, LaLiga Fantasy), portadas, roscos y alineaciones confirmadas de Comuniate (ya las avisamos nosotros). Slugs de tu web: `cm-<id>-<slug>` y `jp-<slug>`; la web enseña titular, foto y resumen y manda a leer la noticia completa en su fuente (no se copia el texto). Marca.com: bloqueado para mis herramientas (no se accede ni se eludió).
- Enlaces: todo aviso enlaza a LA WEB (noticia → /noticias/<slug>, onces → /partido/<slug>, plantilla → inicio), nunca a la fuente externa.
- Reglas: silencio 00:00–08:00 Madrid (se guarda como visto, no se manda), máx. 10 mensajes por pasada, noticias de más de 4 h no se avisan, primera pasada solo guarda y manda "Avisos activados". Si falla una fuente, no se avisa (nunca se inventa).
- Pendiente de verificar con datos reales: formato de nombres de la alineación confirmada de Comuniate (cuando haya partidos con once confirmado) y tamaño real de `mios`.

## 🚫 Fallos ya reportados por Edu (NO repetir; comprobar siempre antes de dar algo por hecho)
Antes de tocar partidos/alineaciones/ficha, repasar esta lista y verificar con captura real.
- **Fases del partido** (siempre así): días antes = alineación PROBABLE con % y % de banquillo → rato antes = CONFIRMADA sin % → en juego = "Partido en juego" con la alineación actual (NUNCA "probable 100%") → final = resumen. Si todos los titulares están al 100% o el partido ya empezó, es confirmada/en juego.
- **Directo**: la cabecera "Equipo 0 - 0 Equipo" va centrada y alineada con los números, pegada al VS sin tapar escudos. El refresco automático (60 s) NO debe echar al usuario ni mover el scroll.
- **Formaciones**: nunca 3-6-1 ni raras; el texto de la formación debe coincidir con el dibujo del campo.
- **Eventos del partido**: minutos EXACTOS con descuento (90+2', 90+10'), con el marcador de cada gol; asistencia dentro de la tarjeta del gol; rojas (también doble amarilla / "Expulsión" de la crónica) con su minuto; cambios por minuto y plegados. Un jugador expulsado NO se cambia: no inventar sustituciones. Iconos de evento no pegados a la puntuación.
- **Nombres/fotos**: resolver el goleador contra los jugadores del equipo (ej. "Adri" = Adrián de la Fuente, no Adrián Niño). Alexander-Arnold = "Trent" en Futmondo; usar la foto de cara (no cuerpo entero, ej. Morante). Escudos Alavés y Málaga: PNG de Futmondo, sin fondo blanco.
- **Ficha de jugador**: sin "Precio: más caro…", sin dorsal/Biwenger/LaLiga Fantasy. Próximos partidos con "J9, J10…" (sin la jornada ya empezada). Si el partido de esa jornada está en juego o sin jugar NO poner "No jugó" (poner En juego / Aún no se ha jugado). Pronóstico con % al lado, sin cuadro "Titularidad".
- **Mercado**: botones (no desplegables ni deslizadores), todos iguales; buscador grande y fijo arriba al escribir (el teclado del móvil no debe tapar lo que escribes); tabla estrecha en móvil; cada jugador en su recuadro; sin fondos blancos raros.
- **Cloudflare KV**: desde el 01/11/2026 hay plan de pago (1 M de escrituras/mes incluidas, luego 5 $ por millón; antes 1.000/día). Aun así, datos cacheados cortos van a Cache API (`withCacheKV`) y no se meten puts nuevos a KV en rutas calientes.
- **Mobile first**: Edu mira casi todo en el móvil; comprobar ancho ~390 px.
- Si cambia la cache de un endpoint, subir la clave (`cambios:v5`…) para no servir datos viejos.
- **Puntos de Futmondo tras el partido**: si el partido ya terminó y aún no han llegado los puntos (Futmondo Social), la página debe seguir buscándolos cada minuto hasta que lleguen (nunca quedarse sin puntos y sin MVP). Regla pedida por Edu: aplicar SIEMPRE a cualquier sitio donde se muestren puntos de partidos terminados.
- **Puntos del partido nuevo = los del anterior (09/11/2026)**: Futmondo marca el partido terminado antes de publicar sus puntos y `fitness` (últimos 5 partidos del mercado) aún acaba en el partido anterior. Nunca poner el último valor de `fitness` en el último partido sin comprobar que está publicado: publicados = máximo de `matches` del equipo en el mercado; terminados = partidos terminados del EQUIPO (no de la lista del jugador: un fichaje tardío tiene la lista incompleta). Lógica y tests en `functions/_lib/fitness.mjs` / `tests/fitness.test.mjs`; la ficha usa `fitLag`. Si falta, se muestra "—", nunca el valor viejo ni un cálculo. Revisados el 09/11: ficha, comparador, `/puntos` (alineación, capitán), `recordPointsHistory` (histórico: si el equipo tiene partidos sin publicar no guarda) y las etiquetas de jornada (`jLab`). `tests/fitness-guard.test.mjs` impide añadir un reparto de `fitness` sin protección.
- **Tope de llamadas por petición (Cloudflare)**: con el plan gratis una Function solo podía hacer ~50 llamadas externas/KV por petición (con el plan de pago, desde el 01/11/2026, son miles, pero se mantiene el reparto en trozos por rapidez y fiabilidad). Endpoints que consultan un jugador cada uno (`/puntos`) se piden desde el cliente en trozos de 8 ids (máx. 12 por petición). Nunca pedir 20-60 jugadores de golpe: la mayoría fallaba y se veían partidos sin puntos.
- Cualquier salvaguarda nueva debe probarse en un partido real con TODOS sus jugadores antes de dar por hecho que funciona (la primera versión de la de puntos escondía los puntos de casi todos).
- **Carga instantánea (swr.js)**: `fantasy/swr.js` envuelve `fetch` de la API (mercado, jugador, jornada, partido…): pinta al instante lo guardado en localStorage y actualiza detrás; si cambia, lanza el evento `cx:swr` y la página se repinta en el sitio (sin mover el scroll). Cualquier página nueva que pida datos de la API debe escuchar `cx:swr` (si no, se queda con lo viejo). No cachear endpoints del usuario (`me`, etc.).
- **Jornadas falsas (mock)**: football-data.org (plan gratis) limita a ~10 peticiones/min. Antes, si fallaba, `getJornadaRaw` devolvía una jornada INVENTADA (Real Madrid–Barcelona "mañana") y se veía como real (J9, J10 y J11 con el mismo partido). Ahora nunca se inventa: se sirve la última copia buena o una jornada vacía. Las jornadas terminadas se cachean 6 h. No abrir muchas jornadas de golpe desde el cliente sin pensar en este límite; si cambia el formato de la caché de `jornada`, subir también el prefijo de `swr.js` (`swr2:`…).

- **Los clubes están en UN solo sitio: `fantasy/teams.js`** (`window.EduTeams`: `canon`, `href`, `alias`). Antes había tres listas con los mismos 20 equipos (teamCanon, CLUB_SLUG y ALI) y de ahí salió el fallo del Alavés (quedaba como `dep` porque la regla del Deportivo iba antes que la suya). Para añadir/cambiar un club, se toca SOLO esa tabla y se pasan los tests (`tests/teams.test.mjs`). Regla: las reglas más concretas van primero (`/alaves/` antes de `/coruna|depor/`).
- **Páginas de partido rotas (13/10/2026)**: un trozo de código suelto (`formOf(p)` sin `p`) metido en `buildOtherMatches` hizo que NINGÚN partido cargara («No se pudo cargar el partido»). Tras CUALQUIER cambio en `mercado.js`, abrir una página de partido real (`/fantasy/guiafantasy/partido/<local>-<visitante>?j=N`, jornada abierta y jornada terminada) y mirar la consola; el error se escribe como `partido: …`. Pasar también `eslint no-undef` antes de subir.

- **Jugadores repetidos en el campo (01/11/2026)**: FutbolFantasy metió una 2ª tanda de 11 (sin posición ni %) en el bloque de titulares y salían 22 por equipo. Defensa en 3 capas: `cleanStarters` (`functions/_lib/starters.mjs`: solo con posición, sin repetidos, máx. 11) en `getFFTeam` y de nuevo en `/once`; `alineacion.js` también quita repetidos y corta en 11; tests en `tests/` que corre el GitHub Action ANTES de publicar (si fallan, no se despliega). Si se toca el lector de FutbolFantasy, añadir/ajustar el test.

- **Partidos jugados ≠ número de jornada (arreglado 01/11/2026)**: con una jornada aplazada (Rayo–Athletic, J8) el equipo lleva un partido menos que la jornada en curso. El denominador de la ficha (partidos y minutos máximos) tienen que ser los partidos REALES del equipo: `playedDenominator`/`teamPlayedMatches` en `functions/_lib/played.mjs` (los saca del mercado: máximo de partidos de los jugadores de ese equipo). Unai Simón salía "9 de 10" y 900' cuando había jugado los 9 de 9 (810'). Si se añade otra pantalla con "X de Y partidos", usar ese mismo cálculo y su test.

## Liga de Edu (verificado con captura de ajustes, 13/10/2026) — "Con Permisoo"
- Futmondo Social, puntuación CONFIGURABLE: Diario AS 50%, Marca 50%, SofaScore 50%, Tiempo de juego 0%, estadísticas básicas. Capitán sí, multiposición sí, estrategias extra sí, entrenador manual, se puede cambiar un jugador ya puntuado, alineaciones bloqueadas en partidos aplazados.
- Primas: 70.000€/punto, 1.000.000€ por jugador en el equipo ideal, 2.000.000€ por MVP de jornada.
- Puntuación verificada con la ayuda oficial de Futmondo (https://help.futmondo.com/article/269-modo-configurable-futmondo-liga-ea-sports) y con 4 jugadores reales: puntos de cada medio (tabla) × su % y se suman (con 50% cada uno aporta la mitad). Estadísticas básicas: 60+ min +1, asistencia +1, gol portero 8 / defensa 6 / centrocampista 4 / delantero 3, portería a cero +1 solo POR/DEF, -1 por cada 2 goles encajados solo POR/DEF, propia -1, penalti fallado -2, doble amarilla -3, roja -5. AS/Marca: 4=14, 3=10, 2=6, 1=2, guion=-2. SofaScore: 10=15 … 6=0, 5,6-5,9=-1, 5-5,5=-2, 3,1-4,9=-3, 0-3=-4 (faltan filas intermedias). Esto vive en `LIGA_CONTEXTO` del backend.

## Registro del duelo y modelo E2 (20/11/2026)
- **Huecos de datos**: Edu vio jugadores sin E (Sancet, Pol Lozano, Bauzà). Causa: el mercado tenía 526 jugadores y `an:ds:v1` solo 486; los que fallaban 3 veces en la vuelta quedaban fuera para siempre, y `deMercado` se rellenaba con el nº de jugadores guardados y lo escondía. Ahora `analiticaRellenar` lee hasta 30 fichas que faltan cada 4 min, `deMercado` es el del mercado y `/analitica` → `sinFicha` lista los que aún faltan.
- **Registro por partido** (`an:duelo:v1`): la previsión se cierra 90 min antes (`previos`) con la E de TODA la plantilla (`pe`), la E2 (`pe2`), el % de FutbolFantasy (`pf`), la situación (`sit`) y el historial de cambios del once de fuera (`hist`). Se puntúa EN CUANTO sale la alineación confirmada (`alineaciones-confirmadas`, solo si se emparejan los 11 con jugadores de Futmondo; si no, espera a Futmondo). Cada resultado guarda `real`, `pe`, `pe2`, `pf`, `src` para recalcular cualquier fórmula después.
- **Modelo E2** (`filasModelo`, `entrenarModelo`, `probModelo` en `functions/_lib/analitica.mjs`; pesos en KV `an:modelo:v1`, se reentrena cada 12 h): regresión logística con titularidad de los 5 últimos partidos, suplente, minutos, tasa de temporada, racha sin jugar, peso y hueco frente al último titular de su línea. Probado en jornadas 6–12 (entrena 6–9, mide 10–12): Brier 0,1576 → 0,1440 y 8,22 → 8,52 aciertos de 11. **En sombra**: no se enseña; `/analitica` → `duelo.modelo2` compara Brier de E2, E y F con los mismos jugadores. Regla: pasa a ser la E de la web solo si gana a E en el duelo real con 3 jornadas medidas.

## Alineación comparativa (20/11/2026, privada)
- Página `/fantasy/comparativa/` (enlace «Alineación comparativa» en el menú Más, solo si `/me` dice admin) + ruta `comparativa` (403 si no es admin). Pestañas: Jugados (cada equipo: nuestro once X/11 contra FF Y/11; cada jugador con foto, E y F en verde/rojo según acertó, sus últimos 5 partidos T/S/– y el porqué de nuestra E: `situacion` → `SIT_TXT`), Próximos (lo que marca cada uno ahora) y Qué aprendemos (`aprendizaje`: por situación, E media, F media y % real de titulares).
- **Once oficial guardado** (KV `an:conf:v1`, clave `jornada:club`): Comuniate lo quita al acabar el partido (por eso el Athletic–Espanyol no se puntuó). Se apunta en cuanto se ve y, si no se vio, se lee de FotMob (`titularesFotmob`, `matchDetails` → `content.lineup.*.starters`, solo partidos ya empezados). Clave de club FotMob: `fmKey` («Deportivo Alavés» → alave).
- Comprobación desde fuera sin sesión: `/api/laquiniela/analitica?detalle=1` (lo mismo sin fotos).

## Ideas pendientes de Edu (hacer cuando acabe lo de "Analiza tu equipo")
1. **Jugadores rentables**: qué jugadores puntúan más en SofaScore, ordenables por calidad-precio (con fuente verificada, nada inventado).
2. **Jugadores con ≥90% de probabilidad de jugar** (datos de FutbolFantasy).
3. **Minutos jugados y rotaciones** (Edu, 13/10/2026): guardar el histórico de minutos de cada jugador (dato real de Futmondo: `mins` por partido en `/jugador`) para saber cuánto tiempo está en el campo. Poder filtrar/ordenar por los que juegan más minutos y por los que casi nunca sustituyen (más tiempo en campo = más opciones de gol y de puntos). Va junto a la idea 2 (apartado de jugadores con más posibilidades de jugar). Solo con datos reales; nada inventado.
4. **Ajuste por rival** (pendiente de confirmar con Edu): medido el 13/10/2026 con 200 jugadores y 849 partidos (J4–J8): contra rival de los 10 primeros −1,6 pts (±0,4) frente a rival de los 10 últimos; casa/fuera casi no cambia (+0,35 ±0,35). Si se aplica, calcularlo en backend y cachearlo, y decir que es medición real de esta liga.

## Hallazgos verificados para Analiza (13/10/2026)
- Puntos de un jugador en la jornada = suma de lo que aporta cada medio (ya × %) + estadísticas básicas; confirmado con la ayuda oficial de Futmondo (ver arriba).
- Lanzadores de penaltis: constante `PENALTY_TAKERS` en el backend (Jornada Perfecta, 06/08/2026; revisar si cambian).
- Dificultad del rival: ESTIMACIÓN propia (aprobada por Edu) con `getTableStats`/`rivalDifficulty` en el backend: clasificación y goles a favor/en contra reales (football-data, partidos terminados, split casa/fuera). Atacantes: goles que encaja el rival; defensas/portero: goles que marca. Con muestra corta se avisa. No hay fuente directa de "puntos concedidos por posición".
- SofaScore por posición: solo hay guías cualitativas (Comuniate, Jornada Perfecta); el artículo oficial de SofaScore no da pesos por posición.

- **Límite de CPU de Cloudflare (aviso 14/10/2026, "Workers CPU limit exceeded" 1.000+ veces/24 h)**: el plan gratis daba ~10 ms de CPU por petición (desde el 01/11/2026 hay plan de pago con hasta 30 s, pero no hay que abusar: la web debe seguir siendo rápida). Causa: `/mercado` leía y parseaba `fmhist` (histórico de varios MB) DOS veces en cada visita. Arreglo: marcador diario `fmhist:day` (no se parsea fmhist salvo 1 vez al día), `fmhist` solo si no hay mapa de temporada, `ffPick` con índice de claves, y caché de respuestas públicas (`EDGE_TTL` + `onRequestGet` → Cache API, cabecera `x-edge: hit`). NUNCA parsear JSON grandes (`fmhist`, `fm:season`, `ff:map5`) en rutas calientes sin caché; al añadir un endpoint público nuevo, ponerlo en `EDGE_TTL`.

## Comparador de jugadores (31/10/2026) — `mercado.js` (bloque `cmp*`), `jugador.css` (`.cmpx-*`)
- Pestaña `comparador` (menú Más). Dos jugadores del mercado de Futmondo; lo básico sale de `all` (mercado) y el detalle de `/jugador?id=` (goles/asistencias, % titular y minutos, valor 5 días/30 días/temporada). `Prob. jugar` = % de FutbolFantasy del mercado.
- Nada se calcula ni se inventa: lo que falta sale como "—". Si `/jugador` falla se usa el último detalle bueno guardado (`gf:cmp:data:v1`, aviso con fecha) y botón "Reintentar".
- Comparaciones guardadas: localStorage del dispositivo (`gf:cmp:saved:v1`, máx. 30), sin gastar escrituras de KV. No se sincronizan entre dispositivos.
- Se pidió las dos fichas a la vez: releer el almacén DESPUÉS de esperar la respuesta (una versión anterior se pisaba y solo guardaba una).
- Se eliminó el comparador antiguo huérfano (sin HTML) que calculaba una "Prob. jugar" con una fórmula inventada.

## 🧪 Redactor automático — lee `docs/redactor.md` antes de tocarlo
- Publica directo en la web y avisa por Telegram con enlace a edumr.es. No crea borradores. Sin `GEMINI_API_KEY` no hace nada. Tope 450.000 tokens/día.
- Código: `cron/src/redactor.js`. Clubes y listados: `FUENTES` (tabla en ESTADO.md). Estilo: `docs/estilo-noticias.md`.
- YouTube solo por la API. El RSS está prohibido. `robots.txt` ilegible = no se toca esa URL. Athletic, Alavés, Marca, AS, Mundo Deportivo y X no son fuente. X ya no se usa ni para pistas. Las pistas las escribe el Worker desde los titulares de FutbolFantasy y Comuniate (solo detección) y el formulario del panel.
- Minuto oficial manda. Fecha solo si la fuente la escribe como día. Sin dato: «sin datos». Corregir una publicada: Guardar el mismo id en el panel. No se duplica ni se reenvía Telegram.
- No pongas secretos ni ids de Cloudflare en el repo. Binding del KV: `PORRA`.

## 📰 Noticias propias y administrador de noticias (07/11/2026)
- Web pública `/noticias`: SOLO noticias propias publicadas (KV `own:news:v1`, enlace `https://edumr.es/n/<id>`, slug web `ed-<id>`) + cajón de Futmondo. Nada copiado de otras webs.
- `noticia?u=` de una web externa: solo administrador; para el resto devuelve `{removed:true}`. `noticias-rapido`: solo administrador.
- Panel privado `/fantasy/admin-noticias/` (noindex): lo ya guardado (borradores antiguos y publicadas), Redactor (vídeos leídos, con el motivo si no se publicó), Comparar (FutbolFantasy/Comuniate/Jornada Perfecta solo para ver) y Estado. El redactor ya no crea borradores. API `admin-noticias` (GET/POST) solo con `isAdmin`.
- Telegram no avisa de noticias de otras webs. Esas piezas solo se comparan en el panel (`ff:news:cron:v1`, `rd:cmp:v1`, `rd:ext:v1`).
- Fuentes del redactor: las de `FUENTES` en `cron/src/redactor.js` y la tabla de ESTADO.md (09/11). Athletic y Alavés no se añaden. El resto de la guía del redactor está en `docs/redactor.md`.
- 07/11: publica una noticia por jugador (clave `videoId:jugador`), miniatura del vídeo si `robots.txt` de i.ytimg.com lo permite, Telegram con foto y enlace a la web.
- 09/11: la frase tiene que ir con ESE jugador y ESE estado. Si no, no hay noticia. No se republican los borradores ya guardados ni se reenvían las noticias viejas. Atribución «Según el club» y enlace al vídeo oficial.
- 08/11: Telegram YA NO avisa de noticias de otras webs (decisión de Edu): solo llegan las propias (redactor) y los demás avisos (alineaciones, mercado…). Por dentro, el redactor compara cada 10 min nuestras noticias con FutbolFantasy/Comuniate/Jornada Perfecta (`rd:cmp:v1`: coincidencias por jugador, cobertura, lo que no tratamos) y guarda un registro de sus titulares (`rd:ext:v1`, 400) para estudiar cómo redactan. Se ve solo en el panel de administrador (pestaña Comparar y dentro de cada noticia).

- Hora en que Futmondo actualiza los valores: el Worker (`cron/src/avisos.js`) lo apunta en KV `mkchg:v2` cuando cambia el valor de algún jugador (con los movimientos de 500.000 o más) (hora real detectada, nunca inventada). Se lee en `/api/laquiniela/mercado-horas`. No dar una hora como fija hasta tener varios días de datos.

## Clasificación, Instrucciones y La Puja (07/12/2026, pedido de Edu)
- **Clasificación nueva** en La Quiniela y La Porra (`fantasy/clasif.css`, clases `.cl-*`; la Porra la tiene en la pestaña «Clasificación», antes «Participantes»): recuadro «Va ganando» (o «Empatados en cabeza»), un punto por partido (verde acierto, rojo fallo, vacío sin jugar, raya sin pronóstico; en la Porra ★ exacto), barra hasta el líder y empates con el mismo puesto. La Porra tiene además vista «General (todas)» hecha con `state.history` + los partidos terminados de la jornada. Todo sale de datos reales de la API; sin datos, nada inventado.
- **Sin dinero (07/12/2026, pedido de Edu: «solo jugamos Jasmin y yo»)**: ni en la Quiniela ni en la Porra se enseña ningún euro (ni 500.000/1.000.000, ni «prima», ni «Reparto de la jornada»). Las clasificaciones ordenan por ACIERTOS (a igualdad, más exactos en la Porra, y menos fallos) y enseñan aciertos, fallos y quién va primero. No volver a pintar importes (la API sigue mandando `prize`, solo se usa para saber si fue acierto).
- **Fuera las pestañas «Instrucciones»** de Quiniela, Porra y Puja (y su panel). No volver a ponerlas.
- **La Puja oculta**: quitada de la barra de cristal y de «Juegos» en las 5 páginas con barra (`fantasy/index.html`, `quiniela`, `porra`, `lapuja`, `cuenta`) y del texto de la cuenta. La página `/fantasy/lapuja/` sigue existiendo (se entra por su dirección). Para volver a enseñarla, añadir otra vez su enlace a la barra (y a `tests/barra.test.mjs`).
- La barra de cristal (`.gd`) lleva `z-index: 100` para quedar siempre por encima de la barra de pestañas de cada juego (`.cx-header`, 60).
- **Quiniela, partido (07/12/2026, pedido de Edu)**: los pronósticos de todos («Edu 1», «Jasmin 1», `.bq-others`) van SIEMPRE a la vista, justo bajo los botones 1 X 2 y fuera del desplegable (tuyo en verde, el otro en azul; con resultado, verde acertó / rojo falló). El desplegable solo lleva la forma de los equipos y los últimos enfrentamientos. Fuera la leyenda «Últimos 5 partidos, el más reciente a la derecha.». No volver a esconder los pronósticos dentro del desplegable ni a poner esa leyenda.
- **Quiniela «General (todas)» rápida (07/12/2026, pedido de Edu: «tarda mucho»)**: `/api/laquiniela/global` leía las 38 jornadas una detrás de otra y, con football-data caducado (J8, J15 y J23 tienen aplazados/adelantados y no se dan por «finales»), tardaba 6–8 s cada pocos minutos (1,4 s en caliente). Ahora `buildGlobal` lee todo a la vez y la ruta está en `EDGE_TTL` (60 s), `SWR_OK` (se responde al momento con la última buena, hasta 5 min) y `SNAP_MAX` (copia en KV, 10 min). Con un partido en juego (`vivo:true` en la respuesta) no se sirve nunca copia vieja. En `quiniela.js`, `loadGlobal` pinta al momento lo último guardado en el móvil (`quiniela:global:v1`) y solo repinta si lo nuevo es distinto; `warmGlobal` la precalienta. `tests/quiniela-global.test.mjs` lo vigila (también que no vuelva a ser secuencial).

- **Cinta de noticias del Inicio (07/12/2026, pedido de Edu)**: negra en modo claro y gris azulado oscuro (`#1b2431`, como el resto de superficies del modo oscuro) en modo oscuro (`.tick` en `inicio.css`, con las pastillas oscuras de siempre). Primero la hizo BLANCA y el mismo día Edu dijo que no le gustaba: NO volver a ponerla blanca (`tests/diario-foto-guard.test.mjs` lo vigila). Siempre en movimiento: la pausa al pasar el ratón solo vale con ratón real (`@media (hover:hover) and (pointer:fine)`; en el móvil `:hover` se queda pegado tras tocar y la cinta se paraba) y NO se apaga con «reducir movimiento» del sistema. No volver a poner ninguna de las dos cosas.
- **Fotos de «Últimos cambios» (07/12/2026)**: «Ante Budimir llega a 10 goles» salía con imagen rota. Causa: el `tid` de goleadores y rachas es de football-data desde el 05/12 y el escudo de reserva usaba el URL de FotMob con ese id. Ahora `getCambiosPropios` saca el escudo del club por su NOMBRE del mercado de Futmondo (`escudoClub`, nunca un URL armado con un id de otra fuente) y el goleador se busca con `deGoleador` (id guardado, nombre exacto o el mismo emparejado estricto de `/lideres`; en Futmondo es «Budimir», en football-data «Ante Budimir»). La fila lleva su `fid` y enlaza a la ficha. En `inicio.js`, si una foto de `#cam` no carga se cae al escudo (`data-f`) y, si tampoco, se quita la imagen (círculo en blanco): nunca imagen rota.

# PARTE B — PÁDEL (`/padel/`)

## Pádel (sección aparte, 30/11/2026)
- Código: `padel/`, `functions/api/palas/`, `functions/_lib/palas.mjs` y `palas-tiendas.mjs`, `scripts/palas/`, `tests/palas.test.mjs`. No toca `/fantasy` ni la Guía Fantasy. Dirección única: `/padel/` (no usar `/palas` ni `/paddle`).
- Reglas completas, fuentes, listas y decisiones de Edu: CLAUDE.md → PARTE B → «Pádel». Léelas antes de tocar nada de pádel.
- Resumen de las reglas de Edu para pádel (las de CLAUDE.md): nunca inventar (sin fuente = «sin dato»; lo deducido con una regla se dice); comprobar yo la web y las fuentes; poco texto y mucho visual, nada de aspecto «IA»; móvil primero, sin saltos; botón de vuelta = flecha en círculo + nombre del sitio; si una fuente falla, el último dato bueno.

# PARTE C — OTRAS SECCIONES

## Web principal (`/`)
- Archivos: `index.html` (Inicio), `proyectos/index.html`, `site.css`, `site.js`, `theme-init.js`, `fonts/archivo-wdth.woff2` (Archivo, ancho variable, alojada aquí: por eso `font-src 'self'` en `_headers`) y `404.html`. Los tres comparten `site.css` y `site.js`; JassTrack también.
- **Rediseño (06/12/2026, pedido de Edu)**: una sola familia (Archivo; titulares estrechos y pesados), cada proyecto con su color a pantalla completa (`--fan`, `--pad`, `--jas`, `--trk`, `--dwn`), barra inferior de 5 secciones en el móvil y menú arriba en escritorio, tema claro/oscuro (clave `theme` en localStorage, por defecto claro). Navegación: Inicio `/`, Proyectos `/proyectos/`, Pádel `/padel/`, JassTrack `/jasstrack/`, Fantasy `/fantasy/` (`/futmondo/*` redirige a `/fantasy/*`; no volver a poner `/futmondo`).
- **Regla de contenido**: nada inventado. Todos los textos de proyectos (frase, descripción, etiquetas, pantallas de las demos) son los de la web anterior; Pádel usa su descripción y los rótulos de su propia página. `tests/web-principal.test.mjs` comprueba que están, que los enlaces existen y que no hay `style`/`script` en línea (la CSP no los deja).
- Un proyecto nuevo = una franja más en `index.html` (clase `b-xxx`, color `--xxx` en `site.css`), su bloque en `proyectos/index.html` (con botón «Entrar en …») y SU PROPIA PÁGINA (`<proyecto>/index.html`, como `jasstrack/`; más `_redirects`, `build.sh`, `deploy.ps1`, `scripts/smoke.mjs` y `tests/web-principal.test.mjs`). Edu (06/12/2026): entrar en un proyecto es como entrar en otra web, nunca un salto a `/proyectos/#ancla` con los demás debajo. `trackeredu/` y `edudownloader/` llevan los mismos textos y demos que su bloque de Proyectos; ninguna página de proyecto marca sección activa en el menú. Las demos usan `.demo` + `.marco` + `.paso` (el cambio de imagen está en `site.js`).
- **Barra de arriba común (06/12/2026, pedido de Edu)**: la misma barra en TODA la web (logo, Inicio, Proyectos, Pádel, JassTrack, Fantasy y botón de tema); solo cambia el logo: EduMR.es en la web principal, emblema de Pádel + «Pádel» en `/padel/`, F verde con balón dorado + «Fantasy» en `/fantasy/` (dibujado plano a partir del logo que hizo Edu con Gemini) (con «EduMR.es» pequeño debajo). En la web principal y JassTrack está en `site.css` (`.top`); en Pádel y Fantasy en `barra.css` (`.gb`, sin `!important` ni estilos de la sección). Si se cambia su aspecto, cambiar los dos. El botón de tema de la barra lleva `id="themeToggle"` (Fantasy). Pádel no tiene modo oscuro: su barra va con `gb-claro` y sin botón de tema. `tests/barra.test.mjs` lo vigila.
- **Barra de cristal y Fantasy en una sola barra (06/12/2026, pedido de Edu)**: debajo de la barra de arriba va UNA barra de cristal gris (estilo iPhone) con lo de cada sección: en escritorio pegada arriba al bajar, en el móvil flotando abajo. Fantasy (`.gd` en `barra.css`, mismo bloque en todas sus páginas): Inicio, Noticias, Mercado, La Puja, La Quiniela, La Porra y Más; en el móvil cinco botones: Inicio, Noticias, Mercado, Juegos (abre Puja, Quiniela y Porra) y Más (Calendario, Comparador, Analiza tu equipo, Equipos y Administración solo para el admin). Se quitó la barra verde y, del menú, «Últimas actualizaciones» y «Clausulazo jugoso» (sus direcciones siguen abriendo). «Jugadores rentables» va dentro de Mercado con el selector «Mercado | Jugadores rentables» (`.mk-seg`). El círculo de usuario (iniciales) va en la barra de arriba (`#userBox` dentro de `.gb-tools`). En el móvil los enlaces de la web se abren con ☰ (`.gb-menu`, `barra.js`). Pádel: Catálogo, Analizar, Comparar (`gd-claro gd-3`; la barra de comparar sube por encima en el móvil). La web principal usa `.dock` de `site.css` con el mismo cristal. En la Guía, los botones son enlaces y `mercado.js` cambia de pestaña sin recargar (`.gd [data-tab]`). Quiniela, Porra y Puja conservan sus pestañas propias (Mi quiniela, Clasificación…). Separación (07/12, pedido de Edu): línea fina bajo la barra de arriba (también `.top` de `site.css`) y, en escritorio, otra vertical entre los enlaces de la web y usuario/tema. El cristal es más transparente (fondo 0,42). **07/12, pedido de Edu: en el ordenador IGUAL que en el móvil** en toda la web: arriba solo logo, usuario, tema y ☰ (los enlaces de la web van en el ☰; en la web principal, en la barra de abajo), y la barra de la sección siempre abajo flotando con 5 botones. No volver a poner los enlaces arriba ni la barra arriba en pantallas grandes.
- **Favicon**: el emblema EduMR (`/img/edumr-icono*`) en todas las páginas; `favicon.ico`, `favicon.png` e `img/favicon*` son copias de él. `padel/favicon.svg` es el logo de Pádel, no el favicon.
- Título de la página: «EduMR | Automatización y Desarrollo».

## JassTrack (`/jasstrack/`)
- `jasstrack/`: `index.html` (usa `site.css`; la versión que enseña se lee de `version.json`), `jasstrack.apk` y `version.json` (versión publicada, con `apkUrl`). Para cambiar la versión que se ofrece, se cambian el APK y su `version.json` a la vez.

## Cómo añadir una sección nueva (convención de este archivo)
- Carpeta propia en la raíz (como `padel/`), su API en `functions/api/<nombre>/` y su lógica en `functions/_lib/<nombre>*.mjs`; no se toca el código de las demás secciones.
- Sus reglas van en una PARTE nueva de CLAUDE.md y AGENTS.md (con su dirección) y una fila en «Mapa de la web».
- Las reglas generales (PARTE 0) valen para todas; las que sean solo de esa sección se escriben en su parte, no en la general.

# PARTE D — AYUDA PÁDEL (`/ayudapadel/`)

## Ayuda Pádel (06/12/2026, pedido de Edu) — sección independiente
- Técnica de pádel para repasar en el móvil antes y después de jugar. NO toca `/padel` ni `/fantasy`. Archivos: `ayudapadel/` (`index.html` portada, `golpe/index.html` ficha, `golpes.js` datos, `inicio.js`, `golpe.js`, `ayuda.css`, `favicon.svg`), `tests/ayudapadel.test.mjs`. Rutas: `/ayudapadel/` y una por golpe en `_redirects` (`/ayudapadel/bandeja /ayudapadel/golpe/ 200`).
- **3D con movimiento real (07/12/2026, pedido de Edu: «como el personaje azul»)**: el muñeco 3D (Quaternius Superhero, CC0, `personaje.js` = glb en base64) repite el gesto REAL: fotogramas del tramo a cámara lenta del vídeo (capturas en el navegador) → MediaPipe Pose (landmarks del mundo) → `mov/<golpe>.json` (33 puntos por fotograma, x derecha, y arriba, z hacia la cámara) → `golpe3d.js` orienta cadera/pecho y apunta cada hueso a su articulación (Catmull-Rom entre fotogramas). Mano derecha cerrada en el puño; pala con medidas FIP. Cada paso con `f: [desde, hasta]` en fotogramas; un paso sin `f` (p. ej. el error) se ve en vídeo. Three.js sin importmap (la CSP no deja scripts en línea): `lib/` con imports relativos. El primer intento (gesto puesto a mano) se descartó: no se entendía.
- Además, **trozos de vídeos reales de YouTube** (API de iframe, `youtube-nocookie`) en bucle: deslizar = cambiar de paso, tocar = pausar, botón 0,5×. Cada ficha enlaza al vídeo original.
- **Nada inventado**: cada paso (título y frase) sale de lo que dice el jugador en el vídeo (transcripción) y su tramo (`s`–`e`, máx. 20 s) se comprueba mirando los fotogramas. Bandeja: «Aprende con Paquito Navarro 2x02 - La Bandeja» (DaleCandela TV, `5c52jcX5HQU`). Un golpe nuevo = una entrada en `golpes.js` + su línea en `_redirects`.
- CSP propia solo en `/ayudapadel/*` (`! Content-Security-Policy` en `_headers`): deja `script-src` de youtube.com/s.ytimg.com y `frame-src` de youtube-nocookie/youtube. El resto de la web sigue sin YouTube.
- En la web principal: franja `b-ayu` (color `--ayu`) en el Inicio y bloque en Proyectos. No va en la barra de 5 secciones.
- **Todos los golpes (07/12/2026, pedido de Edu: «hazlo todo»)**: 14 fichas de la serie «Aprende con Paquito Navarro» (DaleCandela TV), en 4 grupos (`AYUDA_GRUPOS`: Por arriba, En la red, Con la pared, Desde el fondo): bandeja, víbora, remate por 3, remate para que vuelva (5x03), smash plano, volea de derecha, volea de revés, dejada, bajada de pared, salida de pared, contrapared, globo, chiquita y posición al resto. Claves sacadas de la transcripción de cada vídeo (botón «Mostrar transcripción» de YouTube). Con 3D: bandeja, víbora (mismo vídeo 2x02, tramo 183,6 s) y remate por 3 (1x02, tramo 143,9 s); el resto, solo vídeo (la pestaña 3D se oculta). El menú de la ficha dice Inicio · Golpes · <golpe>.
- Ojo: `.gd` es la barra de cristal de `barra.css`; en Ayuda Pádel no usar esa clase (el resumen de la tarjeta es `.gres`).
- **3D mejorado (07/12/2026, Edu: «el 3D está bastante mal, no coge bien»)**: `scripts/ayudapadel/hacer2.py` (MediaPipe en modo VÍDEO): fotogramas cada 0,05–0,1 s; la cabeza de la pala se marca a mano en cada fotograma (`*-pala.txt`: «t clave x y», o «- -» si no se ve) y su dirección va en `mov.p` (la mano se orienta hacia ella y la pala sale de esa dirección, no adivinada); los fotogramas con el tronco girado de golpe frente a sus vecinos se rellenan con los vecinos; izquierda/derecha cambiadas se corrigen con la mano que está junto a la pala; un zurdo se pasa a diestro en espejo (`espejo: true`, la ficha lo dice). El 3D arranca con la misma cámara que el vídeo (`azimut` 0) y el ritmo se ajusta a `mov.dt`. Hecho así: bandeja (36 fotogramas) y saque (16, `bola: "bote"`). Víbora y remate por 3 siguen con los datos antiguos (sin pala marcada): rehacerlos igual.
- **Saque** (07/12/2026): vídeo de Álex Ruiz en PadelForAll (`ZvCFtO0kYJI`), claves de su transcripción.
- **Calentamiento** (`/ayudapadel/calentamiento/`, `calentamiento.js`): 4 fases y orden de Padel Addict, ejemplos de Vitónica; sin minutos por fase (ninguna fuente los da), solo «unos 10 minutos» en total.
- **Diccionario** (`/ayudapadel/diccionario/`, `diccionario.js`): 25 palabras resumidas de lo que dice Paquito Navarro en los vídeos, del glosario de Padel Addict y de Esprit Padel Shop; enlaza a la ficha si la hay; buscador.
- YouTube no deja leer vídeos desde el navegador en la nube («confirma que no eres un robot»): las capturas se hacen con el navegador del ordenador de Edu.
