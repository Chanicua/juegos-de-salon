# Panel del dueño

Página privada en `/panel/` que muestra cuánto y desde dónde se juega. Son **señales de
uso, no personas**: sirven para ver qué juegos gustan, cuántos jugadores se juntan y a
qué horas, no para identificar a nadie (D-44). Since D-349 each browser also keeps a random id,
only to count active users and cohorts: it carries no name, IP, game or page and is never joined
with rooms, Cups, rankings or feedback.

- Publicado: `https://juegosdesalon.cl/panel/`
- Local: `http://localhost:8765/panel/`

No aparece en el menú ni se indexa. El código es público como todo el repo: lo que protege
los datos son las reglas de Firebase, que solo dejan leer al UID del dueño.

## Domains (D-348)

The panel is read by **domain**, each with three bands: 🩺 **Pulse** (operational: the numbers of the
range against the period of the same length right before it, green when they improve and pink when
they worsen), 🔍 **Diagnosis** (tactical: funnels and breakdowns) and 🧭 **Trend** (strategic: by week
or month, with 🚀 marking the versions that first showed up in each period). Every table has a
⬇︎ CSV button. The pure accounts are in `public/panel/dominios.js`.

**📋 WBR, the Weekly Business Review** (`#/wbr`, `#/wbr/2026-11-14` for the week ending that Saturday): the
weekly email's tables for any closed week, by Pacific date (D-561), from `public/panel/wbr.js`, the same module the email uses:
the headline (games finished and started, active browsers, daily active, games per active browser, visits)
and the top 10 games by games finished (as the headline counts them: one phone's, rooms that ended, La Copa's plays), over the week, the four before, this month so far and the two before; "n/a" before
a counter or a game existed. It downloads back to the first of the month two months before its week.
Its **Games** table lists every game finished in the trend, ranked by the closed week, and ends with the total games finished (every public game) and the share of it the top 3, 5, 10 and 20 take, column by column (each column ranks its own games, most finished first: the week in progress reads its own concentration). Column titles are short ("Nov 8–14", "Oct 26–Nov 1"); a partial range carries a * that the line under the headline explains. On the latest closed week a first column shows the week in progress (Sunday to today, "Nov 15–19*"), and this month's partial column ("Nov*") then runs to that same day, not to the closed Saturday; for a look only: the % changes, the ranking and the highlights still read the closed week. Above the headline, two charts: **Games finished: weeks and months** (bars, the weeks on one scale and the months on theirs, a partial one dashed) and **Pace** (the newest week's games finished added up day by day from Sunday, against the week before and the average of the four before it: the partial week compared day for day: today's stretch dashed, since the day is not over, and the % up to yesterday, the full days). The Games table has a **Trend** column, each game's weeks oldest to newest. Then **Weekly active users by game**: distinct browsers that finished each game in the week. Those that started it are kept too but not shown as a table (the owner): a game 2 or more browsers started and none finished gets a ⚠️ highlight; an estimate or a month's average shows one decimal (a real week is always whole) (a month: the average of its full weeks since the game came out, its flag's day to all; the weeks before are not zeros), most first by the closed week, from `jugadores/` (D-590); a week before that count covered it shows `~`, an estimate (the browsers that started a game that week split by each game's share of the games finished). **Every games metric in the WBR, panel and email, says whether it counts games started or games finished** (D-590): never "games played". On a phone its tables scroll sideways with the names pinned. The Sunday email links to its week.

**🔗 Share** (in the WBR's bar, once the data is in): freezes the week shown as it reads now (the trend's JSON, title,
note and time) in `wbrShared/<id>` (a random 22-character id) and copies the link `/wbr/?id=<id>`, a public page that
draws it with the panel's own drawing (`public/panel/wbr-view.js`, shared by `public/wbr/page.js`): light HTML, no
sign-in, nothing else of the panel. Anyone with the link reads it; nobody can list the shares. Under the bar the panel
lists that week's shares with **Copy link** and **Stop sharing** (deletes it: the page then says it is not shared
anymore). A share does not update: share again for the newer numbers. End-to-end: `tools/e2e/wbr/shared.mjs`.

**🎮 Games, the report by game** (`#/game-report`, `#/game-report/2026-11-14` for the week ending that Saturday; under ☰ More, in Games): first a **ranking** of every public game by games finished in the closed week (as the WBR counts them), with the week in progress apart, the change against the week before, its share of all games finished, the browsers that finished it (D-590's count; n/a before), finished of started, and an 8-week sparkline. Below, **one toggle per game** (the top one on by default; several at once) unfolds that game's card: its key metrics over the week in progress and the last 8 closed weeks (games finished and started, finished of started, browsers that finished and started it, games finished per browser, "play again" taps, games finished by channel —solo, one phone in a group, online rooms, La Copa— and rooms created with the share a rival joined). A metric that is zero in every week is left out of the card. Pure part: `public/panel/game-report.js`.

**Lab plays are out of every count of games (D-560).** Summary, Group, Individual and Audience read the
days through `withoutLabGames(days, publicGameCheck(flags))` (`public/panel/public-games.js`): a play
counts only if its game is in `ALL_GAMES` and is neither a lab game (`labs`) nor in La Bodega (or is one of
La Copa's games without a page) and, for a game a flag launched, from the UTC day its `flags/<id>` went to *all*. La Copa's counts read the cups without the lab's (`withoutLabCups`, `meta.lab`). Visits, users, traffic and signals
are not about a game and stay whole; the live views (now, logs, a game's own page) still show lab
plays. The weekly report uses the same function, so the two agree.

**The /labs/ pages write apart (D-584).** On the live site every page under `/labs/` writes to `stats/labs/`
(**Labs** in the environment picker), not `stats/prod/`, so visits, users, traffic, health and the timeline
leave the lab out too. Data from before stays in Live.

| Section | Address | What it answers |
|---|---|---|
| 📊 Summary | `#/summary` | The main metric (**games finished**: rooms with an ending, offline games finished and La Copa games), one card per domain with its change, and what is being played now (`#/now` keeps the full list). |
| 🕑 Timeline | `#/timeline` | The key events one by one (D-408): games that reached an ending (rooms, offline, One a Day, La Copa days; an offline game says whether it was opened from its home card, the 🎲 Random game dice or One a Day), cups created, joined or finished, feedback, and every campaign seen (a splash the first time it reached a phone, once the page was visible, or the donation card opened, D-503; skins are not campaigns; identical rows of one campaign, name and country within two minutes show as one, "N times in a row"; a row carries no browser id, so rows without a name say "N views without a name within 2 minutes (could be different people)", and 3 or more of them within 10 seconds are a robot rendering pages at once and are left out), with who and when (🤖 after the name when the browser said it was a robot); filter by kind, count by day, week or month and by hour, tap a period to list only it. |
| 👥 Group | `#/group` | Rooms step by step (created → a rival came in → ended) with their median length, offline group games finished and replayed, by mode and players per game, the timeline, the group offline log and the room log. |
| 🧍 Individual | `#/individual` | Solo and Uno al día games: finished, left halfway, "otra vez", the **real difficulty** of each game (score and time quartiles from its endings; a variant counts apart), and the solo offline log. |
| 🏆 La Copa | `#/cup` | As before, plus the period before, the Cups step by step (created → 2 or more → started → finished), participation by day of the Cup, and who was left out (D-347) or brought back. |
| 🎮 Games | `#/game-report` | Weekly report by game (see above): a ranking of every public game by games finished in the closed week, and one toggle per game with its key metrics week by week. |
| 📅 Uno al día | `#/daily` | The block that was in Games, with its pulse and its timeline. |
| 🌎 Users | `#/users` | Active browsers per day, in 7 and 30 days, stickiness, new and returning, days since the last visit, frequency in 28 days, cohorts by week (returns on days 1, 7 and 30), and what Audience showed (where from, languages, hour, quota). |
| 🎖️ Profile | `#/profile` | The player profile (D-615). **Pulse**: profile visits (guests and signed-in players) and the browsers that opened it per day, their share of the active browsers, distinct browsers in 7 and 30 days, against the previous period. **Who**: the signed-in players who opened it, by their ranking name, with first and last day, days with a visit, visits, tabs, other players' sheets, «Ver cómo me ven los demás», «Ver mis logros» and whether they signed in or created their account there (`perfilUso/`, owner-only). **Use** and **Way in**: taps by kind, and where each visit came from (pill, its bubble, an achievement window, a link, straight in). **Moving the needle**: accounts created per day before and after the launch (2026-11-23, from `jugadores/<jid>/at`), sign-ins and creations on the profile against elsewhere (counted only since this version), and next-day and 7-day return of browsers that opened it against those that did not (a hint, not proof). From `perfilPt/`, `perfilIdPt/` and `activosPt/` (`public/assets/js/profile-usage.js`); pure part `public/panel/profile-report.js`. |
| 📈 Traffic | `#/traffic` | As before, plus what is shared and the visits each share brings (the viral factor). |
| 💬 Feedback | `#/feedback` | Every player message in full, from the app (🐞 and the inbox) and by email to hola@ (the support agent's `inbox.mjs ingest` files each one as a report, `v: 'email'`), with a filter by channel, from the start rather than the range: who sent it, the game, whether they want a reply, and its stage (🆕 new, 📥 open issue, 🛠️ in a PR, ✅ fixed, 🔒 closed) with links to its issue and PRs. The stage comes from `feedbackEstado/<id>` (owner-only), which `tools/agents/feedback.mjs sync` writes from GitHub on every `feedback-watch` pass; the pure part is `public/panel/feedback.js`. |
| 🔑 Lab keys | `#/lab-keys` | Every lab key (D-345): who has it, 🟢 active (used in the last 14 days), 🟡 quiet or ⚪ never used, from the key hashes `labsUso/` already counts (D-528), and the day of its last use. **➕ New key** creates one in the browser and writes only its fingerprint to `labsLlaves/`; its link is shown once, with 📋 Copy and 📤 Share. **🗑 Remove** deletes it: the link stops at once. The owner's UID may read and write `labsLlaves/` for this; `tools/agents/labs-key.mjs` does the same from the terminal. Pure part: `public/panel/lab-keys.js`. |
| 📱 Screens | `#/screens` | Which screen sizes play, to decide what to design and test for: visits by width band (each band with real phones in it, its share and how many are narrower), the bands that hold 80% of visits, those under 1% (greyed: not worth a design of their own), the width split per day/week/month, height bands and the width × height cross. From `pant/<band>` (`screen-bands.js`), counted since 2026-11-16. The width curve draws the visits as a density over real pixels (log scale; shaded the middle 80%, ▲ the most common width, dashed our 320 px floor; a tap on a block finds its row), and a Cover table gives the narrowest band a design must still fit to cover P50, P80, P90 and P99 of visits (2026-11-25). |
| 🩺 Health | `#/health` | As before. |
| 📣 Campaigns | `#/campaigns` | The control center for everything temporary or switchable on the site (D-477), in three tabs that each say what is on today. Lab flags (D-498) are not here: they are switched on their `/labs/` cards, the one place, and the 🧪 Labs link in the menu shows how many are live for everyone. **🧩 Site features**: one card per fixed feature (☕ Buy me a coffee) with a switch per place it shows (home footer link, end-of-game invitation) and its numbers; saved to Firebase `controls/features/<id>`. **🎨 Site skins**: one card per seasonal template (D-457) with *Every year* (its own days), *These days* (start and end) or *Off*; saved to `controls/skins/<id>`. **📣 Splash**, the splash campaigns (D-454): what the home page shows today, the overlaps of the next 60 days, a 30-day strip, and one card per campaign with its on switch, start and end days (+1 week, +2 weeks, +1 month), ↑↓ order (left of its emoji), a **preview** in a column at the card's right (the real home page with that splash, drawn as a small phone, still until its ▶ is pressed, like a video, and never counted; under the form on a narrow screen), its start and end, each picked as a date and time (the pick is checked: the end after the start and not already past; saved as an exact moment in ISO, a bare day kept from before still meaning the whole day) and **Live Preview 🔎** (opens the home page with it, to try it). Each change is saved to Firebase `splash/` and reaches players on their next visit, without a PR. A campaign marked `audience: 'regulars'` (D-458) reaches only regular players' phones (5 or more visit days in the last four weeks, D-502) even when it is on. **🗄️ Archive** on a card switches it off and moves it to an Archived section at the bottom (saved as `archived: true`); **↩︎ Unarchive** brings it back, off. A tap on an archived campaign opens it into the same still splash preview (▶ plays it) with its **Live Preview 🔎** link and Unarchive; a second tap folds it. New campaigns are still made in `splash.js` by asking Claude. Below the strip, **📊 How they did** (D-461) for the chosen range: per campaign its phones reached, % tapped through, % closed, coverage of home page views, how long the window stayed open, and one bar per day shown, where a day it was off is skipped (exposure counts days shown, so switching it off and on does not dilute it), with new phones a day in its first 3 days against later ones. Conversion (D-466): of the taps, how many finished a game in that tab, and finishes over phones reached. |

`#/games` opens Group and `#/audience` opens Users. Group and individual are split by the
`individual` flag of `MODES` in `games.js` (C-16), in every number and list of the domain view, including the offline log (D-484). `tools/e2e/panel/views.mjs` opens every view in `PATHS.panel` and fails on an error, a broken value (`undefined`, `NaN`), sideways overflow or a log row from another domain: a new view or card is added there.

## Secciones y fichas (D-207)

El panel se navega como un sitio: secciones fijas y una ficha por cada cosa que existe (the sections are D-348's, above).
A la izquierda en el computador; abajo, como barra, en el celular. Todo queda en el `#` de la
URL (`public/panel/rutas.js`), así que Atrás, una recarga o un enlace guardado vuelven al mismo
lugar; el rango y el entorno van detrás solo si no son los de siempre (`#/cup?r=30d&e=dev`).
Los enlaces de antes (`#torneo`, `#resumen`, `#juegos`) siguen sirviendo.
On a phone the bar holds 📊 Summary, WBR, 🕑 Timeline, Feedback and ☰ More; the rest, 🩺 Health included, is under More.

**Panel UX improvements (lab flag `panel-ux`, `#seccion-panel-ux`, `public/panel/ux.js`):** instant runtime rollback by flipping `flags/panel-ux` to `off` on `/labs/` (zero PR). When on:
- **Calm live updates:** background 30 s ticks and Firebase updates on analytical views (or while selecting text, typing or holding a dialog open) defer to a clickable **🔄 New data · Refresh** pill instead of wiping the DOM; horizontal scroll positions of wide tables (`.wbr-scroll`, `.grilla`, `.pant-scroll`) survive redraws.
- **Grouped navigation:** desktop (`≥ 960 px`) groups the sticky sidebar into **Daily · Games · Players · Diagnostics · Controls** with its own scroll so the bottom controls never clip on a laptop; mobile separates **Controls** (`Campaigns`, `Lab keys`, `Labs`) from **Diagnostics** inside ☰ More.
- **Cleaner toolbar & Quick Jump:** `Range` hides on views that ignore it (`Feedback`, `Lab keys`, `Now`, `WBR`, `Games`) and carries a dropdown arrow; `Don't count this browser` moves to a compact `🙈 Excluded` pill in the top bar; `⌘K` / `🔍` opens a Quick Jump dialog for sections, games, cups (including 5-letter code lookup) and rooms.
- **Actionable Summary & Feedback inbox:** Summary opens with a compact **⚡ Needs attention** bar only when there is unhandled/unanswered feedback, a lab flag marked ready in `flagsListas/`, overlapping splash campaigns or a push heartbeat delay; Feedback's 5 stage tiles toggle exact-stage filters alongside a **📧 Needs reply** chip and live search. Tests: `public/panel/ux.test.mjs`, `tools/e2e/panel/ux.mjs`.

| Dirección | Qué muestra |
|---|---|
| `#/now` | Lo que está en juego, sin depender del rango: salas en juego, partidas sin red, copas en curso y celulares conectados. Cada cifra filtra la lista de abajo, que junta copas, salas y partidas sin red de lo más reciente a lo más quieto. Debajo, las copas por empezar. |
| `#/cup` | Cifras de La Copa en el rango, la lista de copas con filtro por estado (en curso, por empezar, terminadas, laboratorio), por juego y por día. By game, a variant other than the default counts apart (`🖌️ Pintaminas · ⚡ Difícil`, D-331). |
| `#/cup/<CÓDIGO>` | **Ficha de copa.** Cabecera (link propio, admin, idioma, audiencia, días, cuándo cierra cada día abierto, inscripción) y tres pestañas: **Tabla** completa, incluidos los días que los jugadores todavía no ven; **Día a día**, la grilla jugador × día con puntaje, tiempo, puntos, jugando ahora, sin terminar, no jugó, comodín y ×2 (also the unused wildcard that landed on its own, D-444); **Historia**, evento por evento (creada, inscripciones, empezó y terminó cada día, sin terminar, abrió y cerró cada día, fin), y aparte lo que la base guarda sin hora (comodín, retiros, inscripción cerrada). |
| `#/games` | Opens 👥 Group since D-348. Before: los juegos de una partida: cifras, partidas por juego y modo (cada barra abre su ficha), jugadores por partida, por día y la bitácora de salas. |
| `#/game/<juego>` | **Ficha de juego.** Partidas, en dos celulares, sin red, salas sin rival y duración típica de sus salas; por modo, por día, sus salas y sus partidas sin red con hora, quién jugó y cómo terminó (D-140, D-210). |
| `#/room/<CÓDIGO>[/<día>]` | **Ficha de sala.** Juego, creada, terminó, cuánto duró, quién ganó, versión y jugadores con su país; si sigue viva, jugadas, chat (solo cuántos) y quién está conectado. Los códigos se reciclan: con el día se pide una en particular. |
| `#/traffic` | **Tráfico del sitio** (D-208): visitas, páginas vistas, cuántas llegan a jugar, visitas por día, de dónde llegan (por sitio, con sus dominios), por qué link (`from=link` de lo compartido, `utm_source`), páginas con sus entradas y cuántas juegan, aparato, primera vez o vuelve y país. |
| `#/audience` | Opens 🌎 Users since D-348, which keeps what it showed: cifras del rango, La Copa contra los otros juegos, de dónde (zona horaria), el país de los jugadores de salas, idiomas, hora y cuota. |
| `#/health` | **Lo que le falla a quien juega** (D-251): cargas que no arrancaron, cargas con fallas por día y por tipo, los errores juntados por qué son (página, navegador, versión, días), páginas con fallas, navegador de los errores y cuánto tarda cada página en poder jugar. |

The bar on top is only what the owner uses (2026-10-28, the owner's request): **Don't count this
browser** and the **range**. The environment is always Live and has no control on screen (a view's
link can still name another, `e=`); the search box by room or cup code is gone (a cup or a room is
still opened by its link, `#/cup/<code>`, `#/room/<code>`).

**La hora es la del Pacífico** (Los Ángeles), la misma con que La Copa parte sus días: la hora de
un juego y la ventana de su día se leen en el mismo reloj. The `stats/` counters are stored by UTC day but every
view regroups them by Pacific date (D-561, below); la hora del gráfico de audiencia es la local del celular.

**Cada nombre lleva la bandera de su país.** En las salas sale de `co` (D-79). En La Copa, de
`co` en `torneos/<código>/players/<pid>`, que la copa guarda al crear o inscribirse desde esta
versión (del huso horario del celular, como en las salas); quien se inscribió antes lo anota
solo la próxima vez que abre su copa (D-209). Los reportes 🐞 lo llevan en su contexto (`pais`).

**El idioma de cada partida** (D-211): cada copa, sala y partida sin red lleva su etiqueta (`ES`,
`PT`; `ES · PT` si en una sala cada uno jugó en el suyo). Sale de `meta.lang` en las copas, de
`l/<rol>` en las salas y de `l` en las partidas sin red; lo de antes no lo tiene.

**Las copas de prueba no se ocultan**: ya se parecen a las reales. Salen con las demás, con la
etiqueta "laboratorio" donde corresponde, y con un filtro para verlas solas.

**Qué es torneo y qué es juego** lo dice el registro (`torneo: true` en `games.js`), no el panel:
el nombre y el emoji de la sección salen de ahí (C-16). Por lo mismo la sección se llama `torneo`
en la URL y no `copa`, que es el id del juego.

## Salud (D-251)

Lo anota `public/assets/js/vigia.js`, un script clásico que cada página con módulos carga en el
`<head>`, antes de las hojas de estilo (no el panel ni las páginas puente). Por ser clásico y no
importar nada, sigue andando cuando lo que falla son los módulos, que es lo que deja una página en
blanco. En `stats/<env>/days/<día>`:

| Clave | Qué cuenta |
|---|---|
| `falla/<tipo>/<página>` | Cargas de esa página donde pasó eso, una vez por carga y tipo: `arranque` (a los 20 s no había arrancado), `recurso` (un script o una hoja de estilos no llegó), `js` (error sin atrapar), `promesa` (promesa rechazada sin atrapar) y `alguna` (cualquiera: cuántas cargas tuvieron un problema). |
| `err/<firma>/n` | Cuántas cargas vieron ese error. La firma junta tipo, mensaje sin números, archivo sin línea, página y familia del navegador. |
| `err/<firma>/d` | `{ k, p, m, f, b, v, at }`: tipo, página, mensaje, archivo:línea, navegador, versión y hora. Lo deja el primero que lo ve. |
| `listo/<página>/<tramo>` | Cuánto tardó en arrancar: `s1` (menos de 1 s), `s3`, `s6`, `s10`, `mas`. Solo cargas a la vista todo el rato. |

- **Arrancar** es que los módulos de la página cargaron y corrieron: lo avisa `trackVisit` con
  `__vigia.listo()`. Si arranca después de los 20 s ya contó como que no arrancó, y su tiempo no se anota.
- **Las cargas no se cuentan dos veces.** Las que arrancaron son las `vistas/<página>` del tráfico;
  las que no, nunca llegaron ahí. Cargas = vistas + no arrancaron. Salud solo muestra tasas sobre eso.
- **Un error viejo sale en gris** con "no se ve desde la X" cuando la versión más nueva del rango
  (de los errores, las salas y las partidas sin red) no lo tuvo.
- 🩺 Salud no lleva punto en la navegación: una falla suelta es normal y no pide nada (D-621).
- **Qué no se anota:** extensiones del navegador, "Script error." sin archivo, `ResizeObserver loop`,
  fetch cancelados, lo que pasa después de cerrar la pestaña, imágenes y audio que no cargaron, ni
  más de diez errores por carga. Las direcciones van sin `?` ni `#` (ahí van los códigos de sala y
  de copa) y del navegador solo su familia y versión mayor.
- **A resent room message doesn't reach Health** (D-320): when a reconnect makes the SDK send again a
  message the room already has, the rules deny the copy, and `best-effort.js` drops it. A message
  that really didn't get through still counts as `promesa`. A failed presence write (`online`) or
  background room note goes only to the console (`console.warn`), which the vigía does not record.
- **Para las pruebas:** `window.__vigia.fallas` lista lo que se mandó en esa carga.

Con `node tools/e2e/look.mjs panel health` se ve con datos sembrados (errores de dos versiones,
una página que no arrancó y tiempos por página).

## Uno al día (D-230)

En `#/games`, el bloque **📅 Uno al día**:
- **Partidas de Uno al día**, de todos: las del modo `uno-al-dia` (`MODO_UNO_AL_DIA` en games.js),
  que cada juego manda al empezar el de hoy. Por día y por juego. En "Partidas por juego" aparece
  también como un modo más (📅).
- De quienes entraron con su nombre y PIN (lee `unoAlDia/` —since D-475 only the days loaded, from its index by day `unoAlDiaDias/`, once the migration marked it complete— e `invitados/`, que enteros solo los deja leer
  al dueño, y la tabla `records/uno-al-dia-racha/siempre`): **jugadores**, **volvió al día siguiente**
  y **volvió a los 7 días** (de los días jugados cuyo siguiente, o séptimo, ya pasó, en cuántos
  volvió), los **jugadores por su mejor racha, desde siempre** (1 día, 2 a 6, 7 a 29, 30 o más) y las **invitaciones
  aceptadas**. Las cuentas son `unoAlDiaDelRango` en aggregate.js. The days a 🧊 saved (markers `{ c: true }`, D-415) were not played, so they count neither as players nor as returns.
- **Qué se hace** y **Avisos**: las señales `uad/<evento>` de todos (`EVENTOS_UAD`
  en stats.js), y el tráfico de `/today/` (páginas vistas y visitas que entraron por ahí).
- Los avisos de Uno al día salen en el bloque de avisos al celular (en `#/cup`, abajo) como `uaddia`,
  `uadracha`, `uadsemana` y `uadadios`. Since D-424 also `uadtemporada` (the season ended), with its raw key
  (`AVISO_LABEL` in panel.js has no label for it) and only its sent ones: its taps
  (`notif=dailyseason`) are not counted yet, since `dailyseason` is not in `VALORES.notif`.

Con `window.__panel.seed({ …, uad: { historia, invitados, rachas } })` se dibuja con datos sembrados
(`node tools/e2e/look.mjs panel games` ya los trae).

## Los avisos al celular (D-233)

En `#/cup`, debajo de las cifras de las copas, el bloque **🔔 Avisos al celular**:

- **Celulares con avisos:** las suscripciones vivas en la última vuelta de `tools/push/notify.mjs`
  (`stats/prod/push/vivas`). Los celulares no se pueden leer uno por uno: `push/` no lo lee nadie.
- **Mandados y tocados, por tipo:** `mandados/<tipo>` lo suma `notify.mjs` (los que el servicio del
  celular aceptó); `aviso/<tipo>`, la página que abrió el aviso (`&notif=<tipo>` en su dirección, en inglés: `notif=deadline` se cuenta como `aviso/plazo`, D-266).
  El porcentaje es tocados sobre mandados en el rango. Los mandados son siempre del sitio publicado.
  Los tipos que no son de La Copa salen después, con su nombre: los de Uno al día son `uaddia`,
  `uadracha`, `uadsemana` y `uadadios` (D-230), and `uadtemporada` (D-424, sent only, see above).
- **Qué abre un aviso:** the service worker (`public/sw.js`, `notificationclick`) opens the notification's
  page only if it is on this site; any other address opens the home page instead.
- **Aperturas de la app instalada:** `pwa/<sistema>`, del `start_url` `./?pwa` de los manifests.
- **Longest gap** (D-565): el hueco más largo entre vueltas del latido en el rango, de
  `stats/prod/push/dias/<día Pacífico>` (`latidoDelRango`), con las vueltas y las reconstrucciones de
  Uno al día; sobre 15 minutos sale en rojo.
- **Última vuelta:** la hora de `stats/prod/push/vuelta`. Si pasaron más de 20 minutos (el latido revisa cada 5, D-565) sale en rojo:
  GitHub pudo apagar el workflow programado (lo hace tras 60 días sin commits) o le faltan los
  secretos.

Con `window.__panel.seed({ …, push: { vuelta, vivas, torneos } })` se dibuja con datos sembrados.

### The owner's release notifications (D-504)

**🔔**, an icon in the panel's top bar next to the owner's photo (dim until this device is on, lit after; its name says what a tap does) (`release-push.js`), subscribes the
device it is tapped on to the site's Web Push and keeps it in `ownerPush/<subId>` (`{ endpoint, keys,
at, device }`, only the owner reads and writes it). Tapped again, it sends a test. publish.yml's last job
runs `tools/push/release.mjs`, which notifies each of those devices when a PR goes live (or does not),
with a tap to the PR's `Ver en:` path (docs/MERGING.md); a dead subscription is removed. On an iPhone it
works only from the site installed on the home screen. A notification's deep link into 📣 Campaigns is
`#/campaigns/<tab>/<id>` (`splash`, `features`, `skins`, `flags`): that tab, the campaign open and ringed.

## La Copa en el panel (D-137)

No usa señales aparte: lee `torneos/` tal como lo guarda la copa (el dueño ya podía leerlo en las
reglas). El calendario de cada copa dice qué juego tocó cada día, y cada resultado trae su
puntaje (0 a 100), su tiempo y su hora. Las cuentas de la copa (qué día va, la tabla) salen del
motor de la copa, `public/cup/engine.js`; el panel no las repite.

It reads only the cups that ended on or after two days before the first day it loads (the period and
the one before it), by `meta/end`, and `feedback/` the same way by `at` (D-473): every number of a
period comes out the same. A cup that ended earlier is read on its own when opened by code or link.
Live rooms redraw the panel at most once a second.

Live rooms are read without their messages (D-474): each room keeps `counts/<type>` = `{ n, at }`,
which the transport bumps on every message, and the panel lists the codes with a shallow read every
30 s and listens per room to `createdAt`, `lastAt`, `game`, `players` and `counts`
(`public/panel/rooms-watch.js`). A room without counters (from before) is read with its messages.

- **Jugando ahora:** tocó Empezar hace menos de media hora y todavía no hay resultado. Mira todos
  los días abiertos, porque el de ayer se puede jugar hasta el fin de hoy.
- **Juego sin terminar:** tocó Empezar y no dejó resultado, y ya no lo está jugando (pasó
  media hora o el día cerró). Se dibuja en gris detrás de las jugadas de su juego.
- **Participación:** juegos jugados de los que se podían jugar, en los días ya cerrados: uno
  por jugador inscrito por día. Quien se inscribió después de que un día cerró no debía ese día.
  Una copa sin días cerrados muestra "sin días cerrados", no 0 %.
- **Inscripción abierta:** según las fechas y según el admin: si la cerró (`closed`), no se dice abierta.
- **Tiempo típico:** la mediana, no el promedio: una persona que dejó el celular media hora
  encendido no mueve la cifra.
- **Va primero:** el dueño ve la tabla completa, incluidos los días que los jugadores todavía no
  pueden ver (cada uno ve un día recién cuando lo jugó o cuando cerró).
- **Sin entorno:** `torneos/` no está separado como `stats/<env>`, así que las copas de prueba
  salen junto a las reales. Las del laboratorio llevan la etiqueta "laboratorio".
- **Se baja entero:** las copas son pocas y chicas. Si algún día pesan, el paso siguiente es un
  índice por `meta/createdAt` en las reglas y pedir solo las del rango.

## Qué se ve

| Sección | Qué muestra | De dónde sale |
|---|---|---|
| **Now** | Salas en juego, celulares conectados, salas vivas (las que latieron hace menos de media hora, D-89), juegos en curso. Lista de salas con código, juego, nombres, quién está conectado, **jugadas**, **mensajes de chat** y última jugada (D-138). Una sala cuenta como *en juego* solo si entró un rival. Solo las del entorno elegido (D-45). | `rooms/` en vivo (índice por `createdAt`), cruzado por código con `stats/<env>` |
| **Offline games** | Las partidas contra el celular, en un celular o solitarias que se están jugando ahora (D-140): juego, modo, cuántos juegan, país, cuándo empezó y la última señal. Sale de la lista a los tres minutos sin señal. También suben al cuadro *partidas sin red ahora* y a *juegos en curso*. | `stats/<env>/days/<día>/live/<id>` (hoy y ayer) |
| **Últimos 7 / 30 días** | Partidas empezadas, en dos celulares (solo las que tuvieron rival), sin red, entradas de un celular a una partida, partidas de hoy (día Pacific) y salas donde nunca entró nadie más (D-138). | `stats/<env>/days/<día>` |
| **Games by game** | Barra por juego, partida por modo: 📡 dos celulares, 📱 un celular, 🤖 contra el celular, 🧍 solo. Los modos salen del registro, y uno nuevo entra solo (C-16). | `rooms` (📡) y `local/<juego>/<modo>/<n>` |
| **Players per game** | Cuántas partidas de 1, 2, … hasta el juego más numeroso del menú (hoy 6, `MAX_PLAYERS`). | `n` de los contadores sin red y cantidad de nombres de cada sala |
| **By day** | Partidas por día, separando dos celulares del resto. | ídem |
| **From where** | Zona horaria del celular (ciudad y región). Cuenta celulares que empezaron o entraron a una partida, no partidas. | `origin/<zona>` |
| **Browser language** | `es-CL`, `pt-BR`, … De dónde es la persona. | `lang/<idioma>` |
| **Language chosen to play** | El del toggle de la app, con su nombre en inglés. En cuál prefiere jugar, que no es lo mismo que de dónde es (D-46). | `applang/<idioma>` |
| **What time people play** | Hora local de cada celular, 0 a 23. | `hour/<h>` |
| **Free plan quota** | Enlace a la consola de uso de Firebase. Los "celulares conectados" son la mejor aproximación a las conexiones simultáneas del plan gratuito. | — |

**Salas cerradas**: una sala que sus jugadores cancelaron (todos con `left`, ver D-50) no
aparece en "Now". Se borra sola en el acto, así que casi nunca alcanza a verse; si alguna
sobrevive al borrado, mostrarla sería decir que hay gente jugando donde ya no hay nadie. Una
sala donde nadie está conectado **sí** sigue apareciendo, apagada: esa partida se puede
retomar hasta que la sala venza (C-6).

**Celulares conectados** cuenta los jugadores con `online: true` en salas vivas. Los modos
sin red no abren conexión (mandan `fetch` sueltos), así que no aparecen ahí ni gastan cuota.

**Partidas sin red en vivo** (D-140): al empezar una partida sin red, el celular deja un
registro en `live/<id>` (un id al azar de diez letras y números) y le sube `beat` una vez por
minuto mientras la pantalla está a la vista y alguien la tocó hace menos de cinco minutos. El
panel la muestra mientras `beat` tenga menos de tres minutos. Una partida retomada después de
recargar la página no vuelve a aparecer: `trackStart` se llama al empezar, no al retomar. Los
días de La Copa no se muestran acá: quién está jugando un juego ya se ve en *Copas en curso*.

**Entorno**: el selector separa lo publicado (`prod`) de las pruebas (`dev`): el computador, la
red de la casa (10/8, 172.16/12, 192.168/16, `.local`) y Tailscale (`*.ts.net`, D-67, D-138).
PR previews count as `dev` too: a `*.github.io` host under `/juegos-de-salon-previews/` (D-429).
A browser marked with the panel's **Don't count this browser** writes its live
activity to `owner`, shown as **My devices**, so the owner's own play stays out of Live (D-471).
Las pruebas de punta a punta pegan contra Firebase de verdad y caen en `dev`, así que no ensucian
las cifras reales. `lab` quedó solo para leer lo que se guardó mientras existió el laboratorio.

**Qué cuenta cada cifra** (D-138):

- **Jugadas** son los mensajes de sala que hizo una persona: un disparo, un intento, una apuesta.
  Cada juego los declara en `jugadas` de `public/assets/js/games.js`. No cuentan las respuestas
  automáticas (`reply`), el anti-trampa (`commit`, `reveal`), las entradas (`hello`), la revancha
  ni el chat. Un juego que no declara `jugadas` cuenta todo menos entradas y chat.
- **Mensajes de chat**: solo cuántos. El panel nunca muestra qué dicen.
- **Partidas** se anotan al empezar, no al terminar: sin red, al elegir el modo; en sala, al
  crearla. Una sala donde nunca entró un segundo jugador no es una partida y se cuenta aparte.
- **Entradas de un celular a una partida**, y también *De dónde*, los idiomas y la hora, suben
  una vez cada vez que un celular empieza o entra a una partida: el mismo celular que juega cinco
  revanchas suma cinco. No son personas.
- **Every view counts Pacific dates (D-561):** each count, range and "today" reads `ptDays()` in `panel.js`
  (`toPacificDays` in `wbr.js`); the logs read the UTC buckets one day wider and keep the rows whose moment is in
  the Pacific range. Counters with no time (failures, shares, campaign reach, pages seen) keep their UTC day; games
  before 2026-10-04 and browsers and visits before 2026-11-16 too. Live views ("Now") and a room's card keep `S.days`. La hora de *A qué hora se juega* sí es la local del celular, tomada al empezar.

Vale también para la lista de "Now", aunque ahí cueste un rodeo: `rooms/` es el nodo real
del transporte y es uno solo para todos los entornos, así que una partida de prueba abre una
sala tan real como la de un jugador. El panel cruza cada sala viva por código contra lo que
`stats/<env>` registró hoy y ayer, y las que quedan fuera las nombra debajo de la lista en vez
de esconderlas: si una sala real no alcanzó a registrarse, tiene que poder verse (D-45).

## Qué se registra y qué no

Sale del celular, por día y por entorno (`public/assets/js/transport/stats.js`):

- **Dos celulares:** `rooms/<CÓDIGO>` con juego, hora del servidor, versión de la app, los
  nombres de quienes entraron (`players/A..F`), el país de cada celular (`co/A..F`, dos
  letras) y quién ganó (`end`). Esos nombres ya viajan a la sala para que el rival los vea;
  acá solo los lee el dueño. El país y el ganador se anotan desde la versión 0.33.6 (D-79).
- **Un celular, contra el celular, solo:** un contador por juego, modo y cantidad de
  jugadores, y mientras se juega un registro en vivo con juego, modo, cantidad de jugadores,
  país del celular y la hora de la última señal (D-140). Desde D-210 lleva también quién juega
  (`name`: los nombres de la partida, o el último que la persona escribió en la app; si nunca
  puso uno, nada) y cómo terminó (`fin`: quién ganó, empate o un detalle como "80/100 · 2:30"; Cuarto Rey, que no
  tiene ganador, manda solo el detalle: `👑 Javi · 29 cartas`).
  A game played in a variant (D-331) keeps the `solo` mode and starts its detail with the variant
  (`hard · 80/100 · 2:30`), so the panel's modes do not multiply.
- **Cualquier modo:** contador de zona horaria, idioma del navegador, idioma elegido en el
  juego y hora local.
- **Cualquier página que se abra** (D-208): `vistas/<página>`; y una vez por pestaña,
  `entradas/<página>`, `ref/<dominio>` (solo el dominio, nunca la dirección), `via/<marca>`,
  `retorno/<nueva|vuelve>`, `disp/<aparato>` y `pais/<país>`. Si esa visita empieza algo,
  `juegan/<página de entrada>`, and, if it came with a mark, `viaJuegan/<marca>` (since 2026-10-29: the
  panel's "Through which link" shows in green how many of each mark went on to play). El panel no se cuenta.
- **Lo que falla al cargar o al jugar** (D-251, ver *Salud*): `falla/`, `err/` y `listo/`, que manda
  `vigia.js` y no `stats.js`.
- **Since D-348:** `fin/<game>/<mode>` (an offline game finished), `otra/<game>` (a replay: the
  same game started again after finishing, detected in `stats.js`), `comparte/<what>` (a share that
  was not cancelled, from `compartir()`; counted only on a web page and never from a robot, `shareCountable` in `stats.js`, so tests run in Node write nothing; the panel readers skip `comparte/app` up to 2026-11-15, the shares earlier tests wrote), and once per visit `vuelta/<band>` (days since the last
  visit: `nueva`, `d1`, `d2-7`, `d8-30`, `d31`) and once per browser and day `frec/<band>` (how many
  of the last 28 days it came: `f1`, `f2-3`, `f4-7`, `f8-14`, `f15`). The browser computes the bands
  from `juegos-de-salon:ultima` and `juegos-de-salon:dias` and sends only the band.
- **Since D-349:** `activos/<id>` = 1 (visited) or 2 (started something), once a day: `<id>` is a
  random 10-character id that lives in the browser (`juegos-de-salon:dispositivo`). Nothing goes
  with it, and it is never joined with names, rooms, Cups or rankings.
- **Since D-590 (2026-11-19):** `juegosPt/<pacific day>/<game>/<id>` = 1, once per game and Pacific day: the same
  random id, with the game: 1 this browser started it, 2 it finished it (a game on one phone, a Cup game or a room that ended); never lowered. The panel files it on its Pacific day as `jugadores/` (`toPacificDays`).
- **Since D-448 (for every player since it left the lab):** `support/<event>`, the steps of ☕ Buy me a coffee (`shown`: the
  end-of-game invitation was shown; `open`: its card opened (D-449); `pay`: its button was tapped;
  `thanks`: Stripe sent the donor back). The panel shows them in 📣 Campaigns as an always-on campaign,
  "☕ Invítame a un café": invitations, cards opened, taps to Stripe and payments in the range, with their
  rates, one bar per day and a CSV (`supportStats` in `public/panel/campaigns.js`).
- **Since D-461:** `splash/<campaign>/<event>`, what each splash window did: `shown`, `reach` (the first
  time on this phone, remembered in `juegos-de-salon:splash-alcance`; a browser with no storage never reaches), `play` (its link tapped), `close`,
  and how long it stayed open before either (`t0` under 3 s, `t1` 3–10 s, `t2` 10 s or more). `shown` and
  `reach` wait until the page is visible (a prerender or background tab counts when it comes to the front). A preview
  never counts. Shown in 📣 Campaigns. Since D-466 also `start` and `finish`: after a Play tap, the first
  game started and the first finished in that tab within 2 hours (sessionStorage `juegos-de-salon:splash-via`).

No sale nunca: dirección IP (no hay servidor que la vea y no se consulta a nadie), los
secretos de las partidas ni el chat. En los modos sin red sale el nombre que la persona ya
escribió en la app, nunca uno que se le pida para esto (D-210, que cambia lo que decía D-44).
Todo es mejor esfuerzo: si el envío falla, nadie se entera y la partida sigue igual.

## La bitácora de salas (D-79)

Al final del panel hay una lista de las **salas jugadas** en el rango elegido arriba, de la
más nueva a la más vieja y paginada de a 20:

| Cuándo | Juego | Jugadores | Ganador |
|---|---|---|---|
| Día y hora de la sala, y su código | Nombre del juego | Cada nombre con la bandera de su país | 🏆 el que ganó, 🤝 si fue empate |

- **Las pruebas no salen.** Corren en el entorno `dev` y el panel abre en `prod`; para verlas
  se cambia el entorno arriba (D-45).
- **Las salas donde nunca entró nadie más tampoco**, porque no son una partida. Hay una
  casilla para incluirlas.
- **Guion en el ganador** quiere decir que no quedó registro: una sala de antes de que esto
  existiera, o un final que no alcanzó a enviarse. No es lo mismo que un empate.

## Los rangos (D-80)

El selector de arriba manda en toda la página, incluida la bitácora: **7, 30, 60 y 90 días, 1
año y lo que va del año** (desde el 1 de enero). La lista vive en `public/panel/aggregate.js`, así que
agregar un rango es sumar una línea.

- **Se baja lo que el rango pide, y nunca menos de lo ya bajado.** Mirar la semana no descarga
  un año; volver de un año a la semana no descarga nada. Mientras llega, el título dice
  "cargando…".
- **La barra "cuándo se juega" cambia de grano:** por día hasta 30, por semana hasta 90 (con la
  fecha del lunes) y por mes de ahí en adelante.
- Hacia atrás solo hay lo que se haya registrado: el panel existe desde la v0.20, y el país y el
  ganador desde la v0.33.6 (D-79).

## Cómo entrar (una sola vez, en la consola de Firebase)

1. **Authentication → Método de acceso → Google → Habilitar.** Es la única forma de
   entrar que acepta el panel. Los jugadores siguen sin autenticarse: no les cambia nada.
2. **Authentication → Settings → Authorized domains:** agregar `juegosdesalon.cl`, que es
   el dominio donde vive el sitio (`localhost` ya viene). Ojo: no sirve autorizar
   `ellokojavi.github.io`, porque redirige con un 301 y el acceso con Google ocurre en el
   dominio final.
3. Abrir `/panel/` y tocar **Entrar con Google** con la cuenta que va a mirar el panel. Como
   las reglas todavía no la conocen, el panel muestra el **UID** de esa cuenta en vez de
   dejar pasar. El selector de cuentas sale siempre, a propósito: entrar con la equivocada
   da un UID igual de válido y el error no se nota hasta después de publicar las reglas.
4. Poner ese UID en las dos líneas `.read` de
   [firebase/database.rules.json](../firebase/database.rules.json) (`rooms` y `stats`), y
   publicar las reglas en **Realtime Database → Rules → Publish**
   ([enlace directo](https://console.firebase.google.com/u/0/project/juegos-de-salon/database/juegos-de-salon-default-rtdb/rules)).
5. Recargar el panel.

> **Ya está hecho.** El UID en las reglas es el de `la cuenta de administrador`. Estos pasos quedan
> por si alguna vez hay que cambiar de cuenta: son esas dos líneas `.read` y volver a
> publicar. Para que sirvan dos cuentas a la vez, la comparación pasa a ser una lista:
> `auth != null && (auth.uid === 'UNO' || auth.uid === 'OTRO')`.

The panel never shows inside another site's frame: if it is framed it hides itself and takes over the
window (an inline script in `public/panel/index.html`).

Mientras el UID no esté en las reglas, nadie (ni el dueño) puede leer `stats/` ni listar
`rooms/`: las reglas fallan cerradas.

Hasta que las reglas nuevas estén publicadas, cada partida deja en la consola del navegador
un `401` del `fetch` de registro: es el rechazo esperado y desaparece al publicarlas. Después
de eso, un `401` en ese `fetch` es una señal de que las reglas y el código se desalinearon.

## Archivos

```
public/panel/
  index.html          Pantalla de entrada y el panel. English only (D-350, see below)
  style.css           What is the panel's own, on the design system's tokens (D-533; its three colours `--pn-*` and escapes in DESIGN.md §4); the rest comes from base.css
  panel.js            Entrada con Google, lecturas en vivo y dibujo
  aggregate.js        Agregación pura (sin DOM ni Firebase)
  aggregate.test.mjs  node public/panel/aggregate.test.mjs
  copas.js            La Copa: copas en curso, cifras del rango, bitácora y la ficha de una copa
                      (grilla jugador × día e historia; puro, sobre el motor de la copa)
  rutas.js            Las direcciones del panel (D-207)
  rutas.test.mjs      node public/panel/rutas.test.mjs
  copas.test.mjs      node public/panel/copas.test.mjs
  adapta.test.mjs     node public/panel/adapta.test.mjs — que el panel se entere solo (C-16)
public/assets/js/
  vigia.js            El vigía (D-251): lo que falla en cada página. Script clásico, sin imports
  vigia.test.mjs      node public/assets/js/vigia.test.mjs
public/assets/js/transport/
  stats.js            Registro desde los juegos y el transporte, por REST
  stats.test.mjs      node public/assets/js/transport/stats.test.mjs
  dispose.js          Despedida de una sala: lo que hace que una cancelada no se vea viva
  dispose.test.mjs    node public/assets/js/transport/dispose.test.mjs
```

`window.__panel.seed({ rooms, days, torneos, push, vista })` dibuja el panel con datos sembrados sin
entrar (gancho de solo lectura, C-14): sirve para probar la página sin cuenta ni base. `vista` es
una ruta (`/torneo/OFICI`) y `push`, la última vuelta de los avisos (D-233). `node tools/e2e/look.mjs panel <toma>`
lo siembra con copas armadas con el motor de verdad, una semana de avisos mandados y tocados, y abre esa vista. Las tomas: `now`, `tournament`, `cup-card`, `cup-days`,
`cup-history`, `games`, `game-card`, `room-card`, `traffic`, `audience`, `health` y `data`.

## Cuando entra un juego, un modo o un idioma nuevo

**No hay que tocar el panel** (canon C-16, D-73). Esta página no tiene listas propias: los
juegos y los modos los lee de `public/assets/js/games.js`, los entornos de `transport/stats.js` y los
idiomas de `i18n.js`. Un juego nuevo aparece con su emoji y su nombre apenas manda su primera
señal; un modo nuevo es una línea en `MODES` de `games.js` y entra con su ícono, su color y su
lugar en la leyenda.

Lo que llega y el panel **no** conoce tampoco se pierde: se dibuja con su clave cruda por
nombre —`juego-nuevo`, un modo con `·` por ícono, un idioma que el navegador sabe nombrar—.
Pasa siempre, porque la app publicada empieza a mandar lo nuevo antes de que nadie mire el
panel, y porque lo de un juego que ya se fue del menú queda guardado igual.

- Para verlo: `node tools/e2e/look.mjs panel data`, que siembra el panel con un juego, un
  modo y un idioma que no existen en el registro.
- Para que no se rompa: `node public/panel/adapta.test.mjs`, que falla si vuelve a aparecer una lista
  copiada en el panel o una enumeración en las reglas de la base.
- El tope de jugadores por partida sale de `MAX_PLAYERS`, derivado del juego más numeroso. Los
  roles de sala (`A`–`F`) siguen topando en seis: un juego de más de seis en dos celulares
  necesita además crecer el transporte y el patrón `$p` de las reglas.
- Lo único que obliga a tocar las reglas de Firebase y publicarlas a mano es una **categoría**
  de señal nueva (algo que no sea juego, modo, jugadores, zona horaria, idioma ni hora).

## Excepciones a los cánones

- **C-3 (languages):** the panel is **English only** (D-350; Spanish only before it). It is not a
  player's screen: one person reads it, and keeping several languages there is cost without benefit.
  Game names come from `name.en` in `games.js`, and dates and numbers are formatted in `en-US`.
- **C-4 (sonido) y C-6 (memoria de partida):** no aplican; no es un juego.

## Qué queda fuera de esta versión

- Duración de la partida y cuántos intentos tomó: no interesa por ahora. Quién ganó sí se
  anota, desde la 0.33.6 (D-79).
- Uso real de la cuota de Firebase (conexiones, descarga): no se lee desde el navegador.
  Las conexiones las vigila una alerta de Cloud Monitoring (RP-22); la descarga, todavía no.
- Geolocalización por IP: descartada a propósito; la zona horaria alcanza.
