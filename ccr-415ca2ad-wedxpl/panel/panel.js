/**
 * Panel del dueño (D-44, D-207): entra con Google, lee las salas vivas, `stats/<env>/days` y las
 * copas de `torneos/`, y dibuja lo que arman `aggregate.js` y `copas.js`.
 *
 * Se navega como un sitio (D-207): cuatro secciones —Ahora, The Cup, Juegos y Audiencia— y una
 * ficha por cada cosa que existe (una copa, un juego, una sala). Toda vista queda en el `#` de la
 * URL (`rutas.js`), así que Atrás, una recarga o un enlace guardado vuelven al mismo lugar. Las
 * horas son las del Pacífico, las mismas con que The Cup parte sus días. English only (D-350): it
 * is not a player screen (exception to C-3, noted in docs/PANEL.md).
 *
 * Nada de acá escribe en la base. Las reglas solo dejan leer al UID del dueño; si la
 * cuenta que entra no es esa, la página lo dice y muestra el UID para ponerlo en las reglas.
 */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-app.js';
import {
  getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, onAuthStateChanged, signOut,
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-auth.js';
import {
  getDatabase, ref, onValue, get, query, orderByChild, orderByKey, startAt, equalTo, set,
} from 'https://www.gstatic.com/firebasejs/12.18.0/firebase-database.js';
import { firebaseConfig } from '../assets/js/firebase-config.js';
import { watchRooms, shallowCodes } from './rooms-watch.js';
import { ALL_GAMES, GAMES, SUELTOS, gameById, gameLabel as etiquetaRegistro, isTorneo, MODES, MODE_IDS, ROOM_MODE, modeIcon, isIndividualMode } from '../assets/js/games.js';
import { juegosCopa } from '../cup/rules.js';
import { LANGS } from '../assets/js/i18n.js';
import { ENVS, notCounted, setNotCounted } from '../assets/js/transport/stats.js';
import { UAD_DIAS, UAD_INDICE, historiaDeDias } from '../assets/js/uad-days.js';
import { $, el } from '../assets/js/ui.js';
import { copaDe, copasEnCurso, resumenCopas, bitacoraCopas, fichaCopa, paisDe, pct, duracion, inicioLabel } from './copas.js';
import {
  DAY, ROOM_TTL, liveRooms, connections, summarize, top, tzLabel, ago, dayOf, codesOfDays, splitByEnv, liveLocal, roomLog,
  paginate, flagOf, whenLabel, horaLabel, fechaLabel, diaPanel, ZONA_PANEL, ZONA_NOMBRE, RANGOS, RANGO_POR_DEFECTO, rangeOf, hoyUtcLabel,
  groupDays, periodLabel, localLog, paisesDeSalas, paisesDelRango, salaDe, mediana, idiomasDeSalas, idiomasDelRango, trafico, pantallas, origenesAgrupados, origenLabel, dayLabel,
  avisosDelRango, AVISO_TIPOS, vueltaAtrasada, latidoDelRango, unoAlDiaDelRango, salud, TRAMOS, navegadorLabel,
} from './aggregate.js';
import { keyEvents, periods as periodosClave, periodOf, byHour, countKinds, KINDS, pacificRange } from './timeline.js';
import { feedbackRows, countStages, STAGES, FILTERS } from './feedback.js';
import { CAMPAIGNS, ACTIVE as SPLASH_ACTIVE, REGULARS, splashHealth } from '../assets/js/splash.js';
import { TEXTS as SUPPORT_TEXTS } from '../assets/js/support.js';
import { dayOf as diaDe, toLocalInput, checkPick, switches, status as campaignStatus, overlaps, move, archive, toRemote, cleanLabel, span, todayOf, dayPlus, campaignStats, supportStats, EARLY_DAYS, skinRows, skinToRemote } from './campaigns.js';
import { TEMPLATES as SKINS } from '../assets/season/templates.js';
import { stateOf as flagState, flag } from '../assets/js/flags.js';
import { publicGameCheck, withoutLabGames, withoutLabCups } from './public-games.js';
import { gameReport, reportStart, REPORT_WEEKS, GAME_METRICS } from './game-report.js';
import { wbrBody } from './wbr-view.js';
import { trend, highlights, trendStart, weekOf, currentWeek, isoDay, toPacificDays, pacificDay, dayLabel as wbrDay } from './wbr.js';
import { FLAGS } from '../assets/js/flag-list.js';
import { SECCIONES, leerRuta, rutaA, rutaEnIngles, seccionDe } from './rutas.js';
import { WIDTH_BANDS, HEIGHT_BANDS } from '../assets/js/screen-bands.js';
import { wireReleasePush } from './release-push.js';
import { labelProblem, newKey, linkOf, fingerprint, keyRows, ACTIVE_DAYS } from './lab-keys.js';
import { LAUNCH_DAY, eventTotals, distinct, pulseByDay, pulse, whoRows, accountsByDay, beforeAfter, returns, countedSince, USES, VIAS, COLUMNS } from './profile-report.js';
import {
  rangoAnterior, variacion, partidasDominio, finales, embudoSalas, dificultad, versiones, versionesEn, usuarios, cohortes,
  senales, SHARES_APP_NOTE, ordenTramos, embudoCopas, aCsv,
} from './dominios.js';
import {
  RANGE_HIDDEN, MOBILE_TABS, DESKTOP_GROUPS, MOBILE_MORE_GROUPS,
  shouldDeferRender, countNeedsReply, filterFeedbackRows, attentionItems, jumpResults,
} from './ux.js';

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

/** El torneo del registro (The Cup): su nombre y su emoji salen de `games.js`, no de acá (C-16). */
const TORNEO = GAMES.find(g => g.torneo) || null;
const ENV_DEFECTO = ENVS[0];
/** The panel is English only (D-350): game and country names in English, numbers in US format. */
const PANEL_LANG = 'en';
const LOCALE = 'en-US';
/** The Cup's games with their English names (D-350). */
const JUEGOS_COPA = juegosCopa(PANEL_LANG);

const S = {
  user: null, env: ENV_DEFECTO, range: RANGO_POR_DEFECTO, ruta: leerRuta(location.hash),
  rooms: {}, days: {}, daysLoaded: false, torneos: {}, torneosLoaded: false, push: null,
  // Cups older than the period, read one by one when opened by code or link (D-473)
  torneosSueltos: {}, renderTimer: null,
  // Uno al día (D-230): la historia de quienes entraron con jugador, las invitaciones y las rachas
  uad: { historia: {}, invitados: {}, rachas: {} },
  // The timeline (D-408): feedback messages, and what is picked in that view
  feedback: {}, unsubFeedback: null,
  // 💬 Feedback: every message (not only the range's) and where each one stands, read on first visit
  fbTodo: null, fbEstado: {}, fbFiltro: 'open', fbCanal: 'all', fbStage: null, fbNeedsReply: false, fbQuery: '',
  unsubFbTodo: null, unsubFbEstado: null,
  // 📣 Campaigns (D-454): Firebase `splash/` (undefined until it answers, null if never saved) and the last save's outcome
  splash: undefined, unsubSplash: null, splashMsg: '',
  // 🧩 Site features and 🎨 skins (D-477): Firebase `controls/` (undefined until it answers), the tab shown and the last save
  controls: undefined, unsubControls: null, flags: undefined, unsubFlags: null, flagsReady: {}, unsubFlagsReady: null,
  controlsMsg: '', campTab: 'splash', campOpen: new Set(), campFoco: null, campPeek: new Set(), campStats: null, tlGrain: null, tlKinds: null, tlPeriod: null, tlAll: false,
  // 📊 Panel UX (lab: #seccion-panel-ux): smart live updates, grouped nav, quick jump, Summary alerts and Feedback inbox
  panelUx: false, pendingUpdate: false, seeded: false,

  unsubRooms: null, unsubDays: null, unsubTorneos: null, unsubPush: null, unsubUad: [], tick: null,
  // Desde qué día está bajado `days`: un rango más largo obliga a pedir de nuevo, uno más corto no
  desdeDia: null,
  // Lo que se eligió dentro de una vista. No va en la URL: es de esta visita, no del lugar.
  logPage: 1, logSolas: false, filtroAhora: 'todo', filtroCopas: 'todas', fichaTab: 'tabla', sinRedTodas: false, erroresTodos: false,
};

/** The days by Pacific date (D-561): what every count and range reads. Live views and a room's card keep S.days (UTC buckets). */
let memoPtDias = { days: null, out: {} };
function ptDays() {
  if (memoPtDias.days !== S.days) memoPtDias = { days: S.days, out: toPacificDays(S.days) };
  return memoPtDias.out;
}
/** Log rows (read from the UTC buckets one day wider) whose moment falls in the Pacific range. */
const enRangoPt = (filas, { from, to }) => filas.filter(f => { const d = pacificDay(f.at || f.endAt || 0); return d >= from && d <= to; });
/** The days with lab plays taken out (lab games, plays before a launch): what every count reads. Live views keep S.days. */
let memoDias = { days: null, flags: null, out: {} };
function playerDays() {
  if (memoDias.days !== S.days || memoDias.flags !== S.flags) memoDias = { days: S.days, flags: S.flags, out: withoutLabGames(ptDays(), publicGameCheck(S.flags || {})) };
  return memoDias.out;
}
/** The days by Pacific date with lab plays out: what the WBR reads (D-560, D-561). */
let memoPt = { days: null, flags: null, out: {} };
function wbrDays() {
  if (memoPt.days !== S.days || memoPt.flags !== S.flags) memoPt = { days: S.days, flags: S.flags, out: playerDays() };
  return memoPt.out;
}
/** The cups without the lab's: what La Copa's counts read (D-560). */
let memoCopas = { torneos: null, out: {} };
function playerCups() {
  if (memoCopas.torneos !== S.torneos) memoCopas = { torneos: S.torneos, out: withoutLabCups(S.torneos) };
  return memoCopas.out;
}
if (S.ruta.r && RANGOS.some(r => r.id === S.ruta.r)) S.range = S.ruta.r;
if (S.ruta.e) S.env = S.ruta.e;

const POR_PAGINA = 20;
const DAY_MS = 86400000;
const SIN_RED_VISIBLES = 20;

/* ------------------------------------------------------------------ */
/* Entrar                                                              */
/* ------------------------------------------------------------------ */
function showScreen(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === id)); }

/**
 * Las fallas de la primera vez tienen una causa única y se pueden nombrar; lo demás sale
 * con su código de Firebase, que es lo que permite diagnosticar lo inesperado (canon C-14).
 * Son ajustes que se hacen una sola vez y no le cambian nada a quienes juegan.
 */
const LOGIN_ERRORES = {
  'auth/operation-not-allowed': 'Google sign-in is not enabled in the Firebase console: Authentication, then Sign-in method. It is done once.',
  'auth/unauthorized-domain': 'This domain is not in the project\'s Authorized domains list: Authentication, then Settings. Add it once.',
  'auth/network-request-failed': 'Could not reach Firebase. It may be your connection or the service is having problems. Try again in a few minutes.',
};

async function login() {
  const provider = new GoogleAuthProvider();
  // Siempre preguntar con qué cuenta: sin esto Google usa la sesión que ya esté abierta y
  // entra sin avisar. Acá importa más que en otras partes, porque el panel es de una cuenta
  // concreta y entrar con la equivocada no se ve: muestra un UID válido, pero el de otra.
  provider.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    // En algunos celulares la ventana emergente no abre: se va y se vuelve.
    if (/popup/.test(e?.code || '')) { await signInWithRedirect(auth, provider); return; }
    const code = e?.code || '';
    $('#login-msg').textContent = LOGIN_ERRORES[code] || `Could not sign in (${code || e?.message || 'error'}).`;
  }
}

function renderUser() {
  const slot = $('#user-slot'); slot.innerHTML = '';
  if (!S.user) return;
  slot.append(el('span', { class: 'user' },
    S.user.photoURL ? el('img', { src: S.user.photoURL, alt: '', referrerpolicy: 'no-referrer' }) : null,
    el('button', { onClick: () => signOut(auth) }, 'Sign out'),
  ));
}

onAuthStateChanged(auth, user => {
  S.user = user;
  renderUser();
  if (!user) { stopListening(); showScreen('screen-login'); $('#uid-help').hidden = true; $('#avisos-dueno').hidden = true; syncTopbarTools(); return; }
  $('#uid').textContent = user.uid;
  showScreen('screen-panel');
  listen();
  $('#avisos-dueno').hidden = false;
  if (!S.releasePushWired) {
    S.releasePushWired = true;
    wireReleasePush({
      button: $('#avisos-dueno'), status: $('#avisos-dueno-msg'),
      save: (id, rec) => set(ref(db, `ownerPush/${id}`), rec),
      exists: async id => (await get(ref(db, `ownerPush/${id}`))).exists(),
    });
  }
});

/* ------------------------------------------------------------------ */
/* Lecturas en vivo                                                    */
/* ------------------------------------------------------------------ */
function denied(e) {
  if (!/permission|denied/i.test(e?.message || e?.code || '')) { console.error(e); return; }
  stopListening();
  showScreen('screen-login');
  $('#login-msg').textContent = 'You are signed in, but this account cannot read the panel.';
  $('#uid-help').hidden = false;
}

function stopListening() {
  S.listenGen = (S.listenGen || 0) + 1; // a pending read of the Uno al día index attaches nothing (D-475)
  if (S.unsubRooms) { S.unsubRooms(); S.unsubRooms = null; }
  if (S.unsubDays) { S.unsubDays(); S.unsubDays = null; }
  if (S.unsubTorneos) { S.unsubTorneos(); S.unsubTorneos = null; }
  if (S.unsubPush) { S.unsubPush(); S.unsubPush = null; }
  if (S.unsubFeedback) { S.unsubFeedback(); S.unsubFeedback = null; }
  if (S.unsubFbTodo) { S.unsubFbTodo(); S.unsubFbTodo = null; S.fbTodo = null; }
  if (S.unsubFbEstado) { S.unsubFbEstado(); S.unsubFbEstado = null; }
  if (S.unsubSplash) { S.unsubSplash(); S.unsubSplash = null; }
  if (S.unsubControls) { S.unsubControls(); S.unsubControls = null; }
  if (S.unsubFlags) { S.unsubFlags(); S.unsubFlags = null; }
  if (S.unsubFlagsReady) { S.unsubFlagsReady(); S.unsubFlagsReady = null; }
  if (S.unsubKeys) { S.unsubKeys(); S.unsubKeys = null; }
  for (const f of S.unsubUad) f();
  S.unsubUad = [];
  if (S.tick) { clearInterval(S.tick); S.tick = null; }
}

function listen() {
  stopListening();
  // The rooms without their messages: each one keeps its own counters (D-474). Updates still
  // redraw the panel at most once a second (D-473).
  S.unsubRooms = watchRooms({
    fb: { db, ref, onValue },
    codes: async () => shallowCodes(firebaseConfig.databaseURL, await auth.currentUser.getIdToken()),
    since: () => Date.now() - ROOM_TTL,
    onChange: rooms => { S.rooms = rooms; renderSoon(); },
    onError: denied,
  });
  // Se baja solo hasta donde llega el rango elegido y nunca menos de lo que ya estaba bajado
  // (D-80): mirar un año son 365 días de registros, y no hay por qué pagarlos mientras se
  // mira la semana. Cambiar a un rango más corto no vuelve a pedir nada.
  // And the period before it, so every number can say how it changed (D-348)
  // The WBR reads back to the first of the month two months before its week
  // One UTC day more: a Pacific date's evening is in the next UTC bucket, its night before in the one before
  const desde = Math.min(rangoAnterior(rangeOf(S.range)).from - 1, S.desdeDia ?? Infinity, S.ruta?.sec === 'wbr' ? trendStart(weekOf(S.ruta.args[0])) - 1 : Infinity, S.ruta?.sec === 'reporte' ? reportStart(weekOf(S.ruta.args[0])) - 1 : Infinity, S.ruta?.sec === 'perfil' ? LAUNCH_DAY - PERFIL_ANTES - 1 : Infinity);
  S.desdeDia = desde;
  S.unsubDays = onValue(query(ref(db, `stats/${S.env}/days`), orderByKey(), startAt(String(desde))), snap => { const first = !S.daysLoaded; S.days = snap.val() || {}; S.daysLoaded = true; first ? render() : renderLive(); }, denied);
  // The cups that were still alive on the first day loaded (D-473): every number of a period
  // (and of the one before it) only looks at cups that ended on or after its first day, so the
  // older ones, which only grow in number, are not downloaded. Two days of margin for the
  // Pacific-time timeline. A cup opened by its code or link is read on its own (`copaSuelta`).
  // Each result still arrives as a delta, so "playing now" and the table move on their own.
  const desdeMs = (desde - 2) * DAY_MS;
  S.unsubTorneos = onValue(query(ref(db, 'torneos'), orderByChild('meta/end'), startAt(desdeMs)), snap => { const first = !S.torneosLoaded; S.torneos = { ...S.torneosSueltos, ...(snap.val() || {}) }; S.torneosLoaded = true; first ? render() : renderLive(); }, denied);
  // Lo que deja notify.mjs en cada vuelta: la hora y las suscripciones vivas (D-233)
  S.unsubPush = onValue(ref(db, `stats/${S.env}/push`), snap => { const first = S.push === null; S.push = snap.val() || {}; first ? render() : renderLive(); }, denied);
  // Uno al día (D-230): son de todos los entornos (la historia vive fuera de stats/). Sin permiso
  // (reglas viejas), queda vacío y el resto del panel sigue
  // The history comes from the index by day (D-475), from the first day loaded on, once the migration
  // marked it complete (`unoAlDiaIndice`); before that, the whole history, as before
  const vuelta = (S.listenGen = (S.listenGen || 0) + 1);
  get(ref(db, UAD_INDICE)).then(m => {
    if (S.listenGen !== vuelta) return; // a newer listen() took over
    const h = m.exists()
      ? onValue(query(ref(db, UAD_DIAS), orderByKey(), startAt(String(desde))), snap => { S.uad = { ...S.uad, historia: historiaDeDias(snap.val() || {}) }; renderLive(); }, () => {})
      : onValue(ref(db, 'unoAlDia'), snap => { S.uad = { ...S.uad, historia: snap.val() || {} }; renderLive(); }, () => {});
    S.unsubUad.push(h);
  }).catch(() => {});
  for (const [clave, ruta] of [['invitados', 'invitados'], ['rachas', 'records/uno-al-dia-racha/siempre']]) {
    S.unsubUad.push(onValue(ref(db, ruta), snap => { S.uad = { ...S.uad, [clave]: snap.val() || {} }; renderLive(); }, () => {}));
  }
  // Feedback for the timeline (D-408): the 🐞 reports and the inbox at the end of every game
  // Only the messages from the first day loaded on (D-473): the timeline is the only one that reads them
  S.unsubFeedback = onValue(query(ref(db, 'feedback'), orderByChild('at'), startAt(desdeMs)), snap => { S.feedback = snap.val() || {}; renderLive(); }, () => {});
  // 📣 Campaigns (D-454): the switches the home page reads
  S.unsubSplash = onValue(ref(db, 'splash'), snap => { const first = S.splash === undefined; S.splash = snap.val(); first ? render() : renderLive(); }, () => { S.splash = null; });
  S.unsubControls = onValue(ref(db, 'controls'), snap => { const first = S.controls === undefined; S.controls = snap.val() || {}; first ? render() : renderLive(); }, () => { S.controls = {}; });
  S.unsubFlags = onValue(ref(db, 'flags'), snap => { const first = S.flags === undefined; S.flags = snap.val() || {}; first ? render() : renderLive(); }, () => { S.flags = {}; });
  S.tick = setInterval(renderLive, 30000); // "hace 3 min" se actualiza solo
}

/* ------------------------------------------------------------------ */
/* Nombres y colores                                                   */
/* ------------------------------------------------------------------ */
/**
 * Nada de listas copiadas acá (C-16). Los juegos, los modos y su ícono salen de `games.js`;
 * los entornos, de `transport/stats.js`; los idiomas, de `i18n.js`. Lo que no está en ninguna
 * de esas listas igual se dibuja, con su clave cruda por nombre: puede ser un juego, un modo
 * o un idioma que el código ya manda y esta página todavía no conoce.
 */
const ENV_VIEJOS = { lab: 'Lab' };                    // went away with the lab (D-67)
const ENV_NOMBRE = { prod: 'Live', dev: 'Local tests', owner: 'My devices', labs: 'Labs', ...ENV_VIEJOS };
const envLabel = env => ENV_NOMBRE[env] || env;
const ENV_OPCIONES = [...ENVS, ...Object.keys(ENV_VIEJOS).filter(e => !ENVS.includes(e))];

/**
 * A language with its English name (D-350). Se lo pregunta al navegador en vez de mantener una
 * tabla: un idioma nuevo en `i18n.js` aparece nombrado sin tocar el panel.
 */
const nombreDeIdioma = (() => {
  let dn = null;
  try { dn = new Intl.DisplayNames([PANEL_LANG], { type: 'language' }); } catch (_) { /* nada */ }
  return code => {
    if (code === 'desconocido') return 'No language';
    let nombre = '';
    try { nombre = dn?.of(code) || ''; } catch (_) { /* clave rara: se muestra tal cual */ }
    if (!nombre || nombre === code) return code;
    return nombre.charAt(0).toUpperCase() + nombre.slice(1);
  };
})();

/** A country with its English name, also asked of the browser. */
const nombreDePais = (() => {
  let dn = null;
  try { dn = new Intl.DisplayNames([PANEL_LANG], { type: 'region' }); } catch (_) { /* nada */ }
  return co => { if (!co || co === 'desconocido') return 'Unknown country'; try { return dn?.of(co) || co; } catch (_) { return co; } };
})();

/**
 * Colores de las barras, en el orden de los modos. Se reparten por posición y no por nombre:
 * un modo nuevo toma el siguiente color en vez de quedar sin uno (C-16).
 */
const PALETA = ['var(--cyan)', 'var(--yellow)', 'var(--pink)', 'var(--lime)', 'var(--purple)'];
let MODOS = [...MODE_IDS];   // los conocidos, más los que traiga la base (lo pone la vista de juegos)
const modeColor = mode => PALETA[Math.max(0, MODOS.indexOf(mode)) % PALETA.length];

/** Colores de las barras que no son de modo: el total, lo que se juega sin red y los idiomas. */
const C_TOTAL = 'var(--cyan)', C_SIN_RED = 'var(--yellow)', C_IDIOMA = 'var(--lime)', C_TORNEO = 'var(--pink)';

/** Un juego de la copa con su emoji y su nombre, del registro de la copa; uno que no está, por su clave. */
// A cup game may come with its variant, 'pintaminas:hard' (D-331): "🖌️ Pintaminas · ⚡ Difícil"
const miniLabel = x => {
  const [id, v] = String(x || '?').split(':');
  const J = JUEGOS_COPA[id];
  if (!J) return String(x || '?');
  return `${J.emoji} ${J.nombre}${v ? ` · ${J.variantes?.[v]?.nombre || v}` : ''}`;
};
const miniEmoji = id => JUEGOS_COPA[String(id).split(':')[0]]?.emoji || '·';
const esJuego = id => !isTorneo(id);
const torneoNombre = TORNEO ? TORNEO.name[PANEL_LANG] || TORNEO.name.es : 'the tournament';
const torneoLabel = TORNEO ? gameLabel(TORNEO.id) : '🏆 Tournament';

/**
 * El nombre de un juego con su emoji. Un juego de The Cup jugado suelto (Conexiones, Toque y Fama:
 * Palabra…) manda su id de la copa; está en el registro de sueltos o en el de la copa, no en el de
 * juegos, y antes salía con su clave cruda (`letras`). Uno que no está en ninguno, por su id (C-16).
 */
function gameLabel(id) {
  if (gameById(id)) return etiquetaRegistro(id, PANEL_LANG);
  const s = SUELTOS.find(x => x.id === id);
  if (s) return `${s.emoji} ${s.name[PANEL_LANG] || s.name.es}`;
  if (JUEGOS_COPA[id]) return miniLabel(id);
  return etiquetaRegistro(id);
}
const nombreJuego = id => gameLabel(id).replace(/^\S+\s/, '');
const emojiJuego = id => (gameLabel(id) !== id ? gameLabel(id).split(' ')[0] : '🎲');

/** Idiomas conocidos primero, en el orden de la app; detrás, lo que haya llegado. */
const ordenIdiomas = pares => [
  ...LANGS.map(l => pares.find(([k]) => k === l)).filter(Boolean),
  ...pares.filter(([k]) => !LANGS.includes(k)),
];

const n = v => Number(v || 0).toLocaleString(LOCALE);
/**
 * Lo que pasó en una sala, con nombre completo (D-138): las jugadas de las personas por un lado
 * y el chat por otro. "176 msjs" se leía como conversación y eran disparos.
 */
const jugadasDe = k => (k === 0 ? 'No moves yet' : k === 1 ? '1 move' : `${n(k)} moves`);
const chatDe = k => (k === 0 ? 'No chat' : k === 1 ? '1 chat message' : `${n(k)} chat messages`);
const minutos = ms => { const m = Math.round(ms / 60000); return m < 1 ? 'under 1 min' : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

/* ------------------------------------------------------------------ */
/* Piezas                                                              */
/* ------------------------------------------------------------------ */
/** La dirección de una vista, conservando el rango y el entorno elegidos. */
const ir = (sec, args = []) => rutaA(sec, args, { r: S.range, e: S.env, rDefecto: RANGO_POR_DEFECTO, eDefecto: ENV_DEFECTO });
const enlace = (sec, args, attrs, ...hijos) => el('a', { href: ir(sec, args), ...attrs }, ...hijos);

/** La bandera de un país, con su nombre al pasar el dedo. Sin país conocido no va nada: un hueco es mejor que inventar uno. */
const bandera = co => (co ? el('span', { class: 'flag', title: nombreDePais(co) }, ` ${flagOf(co)}`) : null);

/** Un nombre con la bandera de su país (D-207): saber dónde se juega es lo que pidió el dueño. */
const quien = (name, co, bot = false) => el('span', { class: 'quien' }, name, bandera(co), bot ? el('span', { title: 'A robot: its browser says it is automated or a crawler' }, ' 🤖') : null);

/**
 * El idioma en que se jugó, como etiqueta corta (`ES`) con su nombre al pasar el dedo (D-211).
 * Una lista se dice una vez cada uno; sin idioma conocido (lo de antes) no va nada.
 */
const idiomaTag = langs => {
  const ls = [...new Set((Array.isArray(langs) ? langs : [langs]).filter(Boolean))];
  return ls.length ? el('span', { class: 'idioma', title: `Played in ${ls.map(nombreDeIdioma).join(' and ')}` }, ls.map(l => l.toUpperCase()).join(' · ')) : null;
};

/** Una cifra. Si lleva `href` u `onClick`, se abre en la lista que la suma: toda cifra se puede revisar. */
function tile(value, label, { hot = false, href = null, onClick = null, pressed = null, info = '', cambio, menosEsMejor = false } = {}) {
  const hijos = [el('b', {}, typeof value === 'string' ? value : n(value)), el('small', {}, label), cambio === undefined ? null : marcaCambio(cambio, menosEsMejor), info ? el('span', { class: 'i' }, info) : null];
  const cls = `tile${hot ? ' tile--hot' : ''}${href || onClick ? ' tile--link' : ''}`;
  if (href) return el('a', { class: cls, href }, ...hijos);
  if (onClick) return el('button', { type: 'button', class: cls, onClick, 'aria-pressed': pressed === null ? null : String(pressed) }, ...hijos);
  return el('div', { class: cls }, ...hijos);
}

/**
 * Una barra con sus segmentos y el total. Cada segmento trae su color ya resuelto: los de
 * modo salen de `segModo`, que lo saca del registro, y los demás de un color fijo. Así
 * ningún nombre de modo queda escrito acá (C-16).
 */
function bar(label, segments, max, { note = '', sub = '', detail = '', cifra = null, href = null } = {}) {
  // La cifra de la derecha es la suma de los segmentos, salvo que la barra diga otra: en los
  // juegos de la copa, el gris de los que quedaron sin terminar se dibuja pero no se cuenta como jugado.
  const total = cifra ?? segments.reduce((s, x) => s + x.value, 0);
  const track = el('div', { class: 'track' });
  for (const x of segments) if (x.value > 0) track.append(el('div', { class: 'fill', style: `width:${max ? (x.value / max) * 100 : 0}%;background:${x.color}`, title: `${x.title || ''} ${n(x.value)}`.trim() }));
  return el(href ? 'a' : 'div', { class: `bar${href ? ' bar--link' : ''}`, href },
    el('span', { class: 'label', title: sub ? `${label} · ${sub}` : label }, label, sub ? el('small', {}, sub) : null),
    track, el('span', { class: 'n' }, n(total), note ? el('span', { class: 'modes' }, ` ${note}`) : null),
    detail ? el('span', { class: 'detail' }, detail) : null);
}

/** Un segmento de un modo (color e ícono del registro) y uno de color fijo. */
const segModo = (mode, value) => ({ color: modeColor(mode), value, title: modeIcon(mode) });
const seg = (color, value) => ({ color, value });

function lista(rows, emptyText = 'Nothing yet.', cls = 'rooms') {
  return rows.length ? el('div', { class: cls }, ...rows) : el('p', { class: 'empty' }, emptyText);
}

/** Un bloque con título y, si hace falta, una nota que dice qué cuenta. */
const bloque = (titulo, nota, ...hijos) => el('div', { class: 'panel' },
  el('p', { class: 'lead' }, titulo), nota ? el('p', { class: 'muted small' }, nota) : null, ...hijos);

/** Botones de filtro: uno marcado. Cada uno de 44 px como mínimo (C-8). */
const filtros = (opciones, actual, elegir, label) => el('div', { class: 'chips', role: 'group', 'aria-label': label },
  ...opciones.map(([v, l]) => el('button', { type: 'button', 'aria-pressed': String(v === actual), onClick: () => elegir(v) }, l)));

/** El título de una sección, y debajo una línea que dice de cuándo es lo que se ve. */
const titulo = (texto, nota) => [el('h2', { class: 'display display--md' }, texto), nota ? el('p', { class: 'muted small' }, nota) : null];

/** Las migas de una ficha: de dónde se llegó, para volver. */
const migas = (...pasos) => el('nav', { class: 'migas', 'aria-label': 'You are in' },
  ...pasos.flatMap(([l, sec, args], i) => [i ? el('span', { 'aria-hidden': 'true' }, ' › ') : null, sec ? enlace(sec, args || [], {}, l) : el('span', {}, l)]));

/** Pares dato–valor de la cabecera de una ficha. */
const datos = pares => el('dl', { class: 'datos' }, ...pares.filter(Boolean).map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v ?? '—'))));

/* ------------------------------------------------------------------ */
/* Reading a number (D-348): change, bands, versions and CSV           */
/* ------------------------------------------------------------------ */

/**
 * The change against the period before. In "Today" the day is not over and most numbers are daily
 * counters with no hour (only rooms and The Cup carry one), so a percent against yesterday's whole
 * day would read every partial day as a drop: it says yesterday's number instead, with no verdict.
 */
function vs(ahora, antes) {
  return S.range === 'today' ? { ayer: antes || 0 } : variacion(ahora, antes);
}

/** "▲ 12 % vs. the period before", green when it improves and pink when it worsens. */
function marcaCambio(c, menosEsMejor = false) {
  if (c && typeof c === 'object') return el('span', { class: 'cambio' }, `yesterday, whole day: ${n(c.ayer)}`);
  if (c === null) return el('span', { class: 'cambio' }, 'new in the period');
  if (c === 0) return el('span', { class: 'cambio' }, '= previous period');
  const mejor = menosEsMejor ? c < 0 : c > 0;
  return el('span', { class: `cambio ${mejor ? 'cambio--bien' : 'cambio--mal'}` }, `${c > 0 ? '▲' : '▼'} ${Math.abs(c)} % vs. previous period`);
}

/** The three bands of every domain: operational, tactical, strategic (D-348). */
const FRANJAS = {
  pulso: ['🩺 Pulse', 'operational: how today and the range are going, against the previous period'],
  diag: ['🔍 Diagnosis', 'tactical: where to look to adjust a game, a text or a notification'],
  tend: ['🧭 Trend', 'strategic: where it is heading, by week or month; pick 90 days or more'],
};
const franja = k => el('div', { class: 'franja' }, el('h3', {}, FRANJAS[k][0]), el('small', {}, FRANJAS[k][1]));

/** Downloads rows as a CSV named after the block and the range. */
function descargarCsv(nombre, filas) {
  const blob = new Blob([aCsv(filas)], { type: 'text/csv;charset=utf-8' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `panel-${nombre}-${S.range}.csv` });
  document.body.append(a); a.click(); a.remove();
}
/** A block with its "⬇︎ CSV" button: every table of the panel can leave it (D-348). */
const conCsv = (nodo, nombre, filas) => {
  if (filas?.length) nodo.append(el('button', { type: 'button', class: 'btn btn--ghost btn--sm csv', onClick: () => descargarCsv(nombre, typeof filas === 'function' ? filas() : filas) }, '⬇︎ CSV'));
  return nodo;
};

/** The versions that first showed up in a period, for its bar (D-348): "we changed X" next to "Y happened". */
let MARCAS = [];
const subVersion = (d, grano) => {
  const hasta = grano === 'mes' ? d.day + 30 : grano === 'semana' ? d.day + 6 : d.day;
  const vs = versionesEn(MARCAS, d.day, hasta);
  return vs.length ? `🚀 ${vs.length > 2 ? `${vs[0]} … ${vs.at(-1)}` : vs.join(', ')}` : '';
};

/** A timeline: one bar per period with its segments and the versions that came out in it. */
function serie(titulo, nota, byDay, rango, campos, nombre) {
  const periodos = groupDays(byDay, rango.grano);
  const max = Math.max(0, ...periodos.map(d => campos.reduce((k, [c]) => k + (d[c] || 0), 0)));
  const nodo = bloque(titulo, `${nota ? `${nota} ` : ''}🚀 marks the versions released in that period.${rango.grano === 'semana' ? ' The date is the Monday of each week.' : ''}`,
    lista(periodos.map(d => bar(d.label, campos.map(([c, color]) => seg(color, d[c] || 0)), max, { sub: subVersion(d, rango.grano) })), 'Nothing yet.', 'bars'));
  return conCsv(nodo, nombre, periodos.map(({ label, day, ...x }) => ({ periodo: label, ...x })));
}

/** El título del rango, con "cargando" mientras falta algo: un año a medio bajar no es un año vacío (C-14). */
function tituloRango() {
  const rango = rangeOf(S.range);
  const falta = S.daysLoaded && S.desdeDia !== null && rango.from < S.desdeDia;
  return rango.titulo + (S.daysLoaded && !falta && S.torneosLoaded ? '' : ' · loading…');
}

/** Las salas vivas del entorno mirado, con el país de cada jugador; y aparte las de otro entorno (D-45). */
function salasVivas(now) {
  const vivas = liveRooms(S.rooms, now, paisesDeSalas(S.days, now), idiomasDeSalas(S.days, now));
  return splitByEnv(vivas, codesOfDays(S.days, now), { loaded: S.daysLoaded });
}

/* ------------------------------------------------------------------ */
/* Filas                                                               */
/* ------------------------------------------------------------------ */
/** Una sala viva: se abre en su ficha. */
function filaSala(r, now) {
  return enlace('sala', [r.code], { class: `room${r.active ? ' active' : ''}` },
    el('div', {}, el('div', { class: 'code' }, r.code), el('div', { class: 'meta', style: 'text-align:left' }, gameLabel(r.game), ' ', idiomaTag(r.players.map(p => p.lang)))),
    el('div', { class: 'who' }, r.players.map(p => el('span', {}, el('i', { class: p.online ? 'on' : '' }), quien(p.name, p.co)))),
    el('div', { class: 'meta' }, jugadasDe(r.jugadas), el('br'), chatDe(r.chat), el('br'),
      r.lastPlayAt ? `last move ${ago(r.lastPlayAt, now)}` : `activity ${ago(r.lastAt, now)}`, el('br'), `created ${ago(r.createdAt, now)}`),
  );
}

/**
 * Una partida sin red que se está jugando (D-140): el juego, el modo con su nombre completo,
 * cuántos juegan en ese celular, de qué país es y, si la app lo sabe, quién juega (D-210).
 */
function filaSinRed(p, now) {
  const modo = MODES[p.mode] ? `${modeIcon(p.mode)} ${MODES[p.mode].label}` : p.mode;
  const cuantos = p.n === 1 ? '1 player' : `${n(p.n)} players`;
  return enlace('juego', [p.game], { class: 'room active' },
    el('div', { class: 'code' }, emojiJuego(p.game)),
    el('div', { class: 'cuerpo' },
      el('div', { class: 'cname' }, nombreJuego(p.game)),
      // Quién juega, si la app lo sabe (D-210); si no, solo su bandera
      el('div', { class: 'who' }, el('span', {}, el('i', { class: 'on' }), p.name ? quien(p.name, p.co) : ['no name', bandera(p.co)])),
      el('div', { class: 'sub' }, `${modo} · ${cuantos} `, idiomaTag(p.lang))),
    el('div', { class: 'meta' }, `started ${ago(p.at, now)}`, el('br'), `last signal ${ago(p.beat, now)}`),
  );
}

/**
 * Una copa en curso: en qué día va, qué juego toca, quién ya lo jugó (✓) y quién lo está
 * jugando en este momento (punto verde). Se abre en su ficha.
 */
function filaCopa(c, now) {
  const hoy = c.hoy;
  const enCurso = c.estado === 'en-curso';
  const cuando = enCurso ? `Day ${c.dia} of ${c.days}: ${miniLabel(hoy.juego)}` : `Starts ${inicioLabel(c.start)}, ${c.days} days`;
  const atrasados = c.jugando.filter(x => !hoy || x.dia !== hoy.dia);
  const gente = hoy
    ? hoy.jugadores.map(j => el('span', { class: j.jugo ? 'ok' : '', title: j.jugo ? 'Already played today\'s' : j.jugando ? 'Playing it now' : 'Has not played it yet' },
      el('i', { class: j.jugando ? 'on' : '' }), quien(j.name, j.co), j.jugo ? ' ✓' : ''))
    : [el('span', {}, `${n(c.jugadores)} ${c.jugadores === 1 ? 'player signed up' : 'players signed up'}`)];
  return enlace('torneo', [c.code], { class: `room copa${c.jugando.length ? ' active' : ''}` },
    el('div', {}, el('div', { class: 'code' }, c.code), c.alias ? el('div', { class: 'meta', style: 'text-align:left' }, `/${c.alias}`) : null),
    el('div', { class: 'cuerpo' },
      el('div', { class: 'cname' }, c.name, ' ', idiomaTag(c.lang), c.lab ? el('span', { class: 'tag', title: 'Created from the lab: its admin can fast-forward the days to test' }, 'lab') : null),
      el('div', { class: 'sub' }, cuando),
      el('div', { class: 'who' }, ...gente),
      atrasados.length ? el('div', { class: 'sub' }, 'Playing an earlier day now: ', ...atrasados.flatMap((x, i) => [i ? ', ' : '', quien(x.name, x.co), ` (day ${x.dia}, ${miniLabel(x.juego)})`])) : null,
    ),
    el('div', { class: 'meta' },
      hoy ? `${hoy.jugaron} of ${hoy.jugadores.length} played` : (c.inscripcion ? 'sign-up open' : 'sign-up closed'), el('br'),
      c.ultimo ? `last result ${ago(c.ultimo, now)}` : 'no results', el('br'),
      c.primero ? ['leading: ', quien(c.primero.name, c.primero.co), `${c.primero.empatados > 1 ? ` and ${c.primero.empatados - 1} more` : ''} (${n(c.primero.total)})`] : '',
    ),
  );
}

const estadoTexto = c => (c.estado === 'terminada' ? (c.fin ? 'ended early' : 'finished') : c.estado === 'por-empezar' ? 'not started' : `day ${c.dia} of ${c.days}`);

/** Una copa del rango en la lista de The Cup: cuándo, cuánta gente, cuánto se jugó y quién gana. */
function filaCopaLog(c) {
  const p = pct(c.participacion);
  const otros = c.primero?.empatados > 1 ? ` and ${c.primero.empatados - 1} more` : '';
  const quienVa = !c.primero ? el('span', { class: 'none' }, '—')
    : c.estado === 'terminada' ? el('span', { class: 'won' }, '🏆 ', quien(c.primero.name, c.primero.co), otros)
      : el('span', { class: 'va', title: 'Leading the standings' }, '▲ ', quien(c.primero.name, c.primero.co), otros);
  return enlace('torneo', [c.code], { class: 'log-row' },
    el('div', { class: 'when' }, inicioLabel(c.start), el('br'), el('span', { class: 'code' }, c.code)),
    el('div', { class: 'game' }, c.name, ' ', idiomaTag(c.lang), c.lab ? el('span', { class: 'tag' }, 'lab') : null),
    el('div', { class: 'who' },
      el('span', { class: 'q' }, estadoTexto(c)),
      el('span', { class: 'q' }, `${n(c.jugadores)} ${c.jugadores === 1 ? 'player' : 'players'}`),
      el('span', { class: 'q', title: 'Games played out of those that could be played, on days already closed' }, p === null ? 'no closed days' : `participation ${p}%`),
    ),
    el('div', { class: 'win' }, quienVa),
  );
}

/** Una sala jugada en la bitácora (D-79): cuándo, quiénes con su bandera, qué juego y quién ganó. */
function filaSalaLog(f) {
  const ganador = f.winner ? el('span', { class: 'won' }, '🏆 ', quien(f.winnerName, f.players.find(p => p.role === f.winner)?.co))
    : f.empate ? el('span', { class: 'tie' }, '🤝 Tie')
      : el('span', { class: 'none', title: 'This room ended with no record of who won' }, '—');
  return enlace('sala', [f.code, f.day], { class: 'log-row' },
    el('div', { class: 'when' }, whenLabel(f.at), el('br'), el('span', { class: 'code' }, f.code)),
    el('div', { class: 'game' }, gameLabel(f.game), ' ', idiomaTag(f.langs)),
    el('div', { class: 'who' }, ...f.players.map(p => el('span', { class: 'q' }, quien(p.name, p.co)))),
    el('div', { class: 'win' }, ganador),
  );
}

/**
 * Una partida sin red ya jugada (D-140, D-210): cuándo, el juego si se pide, quién jugó con su
 * bandera (o "sin nombre", si la app no lo sabía), el modo y cómo terminó.
 */
function filaSinRedLog(p, { conJuego = false } = {}) {
  const modo = MODES[p.mode] ? `${modeIcon(p.mode)} ${MODES[p.mode].label}` : p.mode;
  const fin = p.fin;
  const resultado = !fin ? el('span', { class: 'none', title: 'It did not reach the end, or it predates recording that (D-210)' }, `at least ${minutos(p.minMs)}`)
    : fin.empate ? el('span', { class: 'tie' }, '🤝 Tie')
      : fin.ganador ? el('span', { class: 'won' }, '🏆 ', quien(fin.ganador, p.co))
        : el('span', { class: 'va' }, '✓ finished');
  return el('div', { class: 'log-row', 'data-mode': p.mode || '' },
    el('div', { class: 'when' }, whenLabel(p.at), p.v ? [el('br'), `v${p.v}`] : null),
    el('div', { class: 'game' }, conJuego ? [gameLabel(p.game), ' ', idiomaTag(p.lang), el('br')] : null, el('small', {}, modo, conJuego ? null : [' ', idiomaTag(p.lang)])),
    el('div', { class: 'who' },
      el('span', { class: 'q' }, p.name ? quien(p.name, p.co) : ['no name', bandera(p.co)]),
      p.n > 1 && !p.name ? el('span', { class: 'q' }, `${n(p.n)} players`) : null,
      fin?.detalle ? el('span', { class: 'q' }, fin.detalle) : null,
      fin ? el('span', { class: 'q' }, `lasted ${minutos(p.minMs)}`) : null),
    el('div', { class: 'win' }, resultado));
}

/** El paginado de una lista: anterior, cuántas y siguiente. */
function paginado(page, pages, desde, cuantas, total, nombre, cambiar) {
  if (!total) return null;
  return el('div', { class: 'pager' },
    el('button', { class: 'btn btn--ghost btn--sm', disabled: page <= 1, onClick: () => cambiar(page - 1) }, '‹ Previous'),
    el('span', { class: 'muted small' }, `${desde + 1}–${Math.min(desde + cuantas, total)} of ${n(total)} ${nombre(total)}`),
    el('button', { class: 'btn btn--ghost btn--sm', disabled: page >= pages, onClick: () => cambiar(page + 1) }, 'Next ›'),
  );
}

/* ------------------------------------------------------------------ */
/* Ahora                                                               */
/* ------------------------------------------------------------------ */
/** Lo que está en juego en este momento. No depende del rango. */
function vistaAhora(now) {
  const { propias: live, ajenas } = salasVivas(now);
  const active = live.filter(r => r.active);
  const sinRed = liveLocal(S.days, now);
  const copas = copasEnCurso(S.torneos, now);
  const enCurso = copas.filter(c => c.estado === 'en-curso');
  const porEmpezar = copas.filter(c => c.estado === 'por-empezar');
  const jugandoMini = copas.reduce((k, c) => k + c.jugando.length, 0);

  // Cada cifra filtra la lista de abajo: lo que suma está a un toque (D-207)
  const filtrar = f => () => { S.filtroAhora = S.filtroAhora === f ? 'todo' : f; render(); };
  const tiles = el('div', { class: 'tiles' },
    tile(active.length, `rooms in play · ${n(live.length)} alive`, { hot: active.length > 0, onClick: filtrar('sala'), pressed: S.filtroAhora === 'sala', info: 'see which' }),
    tile(sinRed.length, 'offline games now', { hot: sinRed.length > 0, onClick: filtrar('sinred'), pressed: S.filtroAhora === 'sinred', info: 'see which' }),
    tile(enCurso.length, `cups in progress · ${n(jugandoMini)} playing a cup game`, { hot: jugandoMini > 0, onClick: filtrar('torneo'), pressed: S.filtroAhora === 'torneo', info: 'see which' }),
    tile(connections(live), 'phones connected', { info: 'Blaze: no practical cap (alert at 80)' }),
  );

  // Una sola lista, de lo que dio señal más recién a lo más quieto
  const señalCopa = c => Math.max(c.ultimo || 0, c.createdAt || 0, ...c.jugando.map(j => j.desde));
  const items = [
    ...enCurso.map(c => ({ t: 'torneo', at: señalCopa(c), fila: filaCopa(c, now) })),
    ...live.map(r => ({ t: 'sala', at: r.lastAt, fila: filaSala(r, now) })),
    ...sinRed.map(p => ({ t: 'sinred', at: p.beat, fila: filaSinRed(p, now) })),
  ].sort((a, b) => b.at - a.at);
  const cuantos = t => items.filter(x => x.t === t).length;
  const visibles = items.filter(x => S.filtroAhora === 'todo' || x.t === S.filtroAhora);
  const cargando = !S.daysLoaded || !S.torneosLoaded;
  const vacio = cargando ? 'Loading…' : { todo: 'Nothing is in play right now.', torneo: 'No cups in progress.', sala: 'No rooms alive right now.', sinred: 'Nobody is playing offline right now.' }[S.filtroAhora];

  const enJuego = bloque('In play', 'Most recent first. Green dot: playing now. ✓ in cups: played today. Idle rooms show for 30 min.',
    filtros([['todo', `All · ${items.length}`], ['torneo', `Cups · ${cuantos('torneo')}`], ['sala', `Rooms · ${cuantos('sala')}`], ['sinred', `Offline · ${cuantos('sinred')}`]], S.filtroAhora, v => { S.filtroAhora = v; render(); }, 'What to show'),
    lista(visibles.map(x => x.fila), vacio));
  // Nunca esconder en silencio: una sala puede quedar fuera por ser de otro entorno, pero
  // también porque su registro de señales falló, que es mejor esfuerzo y falla callado (C-14).
  if (ajenas.length && (S.filtroAhora === 'todo' || S.filtroAhora === 'sala')) {
    const una = ajenas.length === 1;
    enJuego.append(el('p', { class: 'empty', style: 'margin-top:8px' },
      `${una ? 'There is an open room that is not' : `There are ${n(ajenas.length)} open rooms that are not`} from ${envLabel(S.env)}, so ${una ? 'it is' : 'they are'} not counted here: ${ajenas.map(r => r.code).join(', ')}. `
      + 'They are usually test games played on the computer, on the home network or over Tailscale, and they delete themselves after half an hour idle.'));
  }

  return [
    ...titulo('Now', 'Live; ignores the range.'),
    tiles, enJuego,
    porEmpezar.length ? bloque('Not started', 'Cups that have not started yet.', lista(porEmpezar.map(c => filaCopa(c, now)))) : null,
  ];
}

/* ------------------------------------------------------------------ */
/* The Cup                                                             */
/* ------------------------------------------------------------------ */
/** Barras por idioma, en el orden de la app y con su nombre (D-211). */
function porIdioma(titulo, nota, cuenta) {
  const pares = ordenIdiomas(Object.entries(cuenta || {}).filter(([, v]) => v > 0));
  const max = Math.max(0, ...pares.map(([, v]) => v));
  return bloque(titulo, nota, lista(pares.map(([k, v]) => bar(`${k.toUpperCase()} · ${nombreDeIdioma(k)}`, [seg(C_IDIOMA, v)], max)), 'Nothing yet.', 'bars'));
}

function vistaCopa(now) {
  const rango = rangeOf(S.range);
  const rc = resumenCopas(playerCups(), rango, now);
  const part = pct(rc.participacion);
  const cargando = S.torneosLoaded ? null : 'Loading the cups…';

  const todas = bitacoraCopas(S.torneos, rango, now);
  const ESTADOS = [['todas', 'All'], ['en-curso', 'In progress'], ['por-empezar', 'Not started'], ['terminada', 'Finished'], ['lab', 'Lab']];
  const es = (c, v) => v === 'todas' || (v === 'lab' ? c.lab : c.estado === v);
  const periodosM = groupDays(rc.porDia, rango.grano);
  const maxM = Math.max(0, ...rc.porJuego.map(m => m.jugadas + m.abandonos));
  const maxMD = Math.max(0, ...periodosM.map(d => d.total));
  const verTodas = () => { S.filtroCopas = 'todas'; render(); };
  // The period before and the funnel (D-348); who was left out of a cup (D-347)
  const rca = resumenCopas(playerCups(), rangoAnterior(rango), now);
  const ec = embudoCopas(playerCups(), rango, now);
  const pasos = [['Created', ec.creadas], ['With 2 or more players', ec.conGente], ['Started', ec.partieron], ['Finished with 2 or more', ec.terminadas]];
  const maxDia = Math.max(0, ...ec.porDia.map(d => d.esperado));

  return [
    ...titulo(`${torneoLabel} · ${tituloRango()}`, 'Cups open in the range, test ones included.'),
    franja('pulso'),
    el('div', { class: 'tiles' },
      tile(rc.copas, 'active cups', { onClick: verTodas, cambio: vs(rc.copas, rca.copas) }),
      tile(rc.nuevas, 'new cups', { cambio: vs(rc.nuevas, rca.nuevas) }),
      tile(rc.inscripciones, 'players signed up'),
      tile(rc.jugadas, 'games played', { cambio: vs(rc.jugadas, rca.jugadas) }),
      tile(part === null ? '—' : `${part}%`, 'participation', { info: 'played out of those that could be played, on closed days' }),
      tile(rc.abandonos, 'games left unfinished'),
    ),
    franja('diag'),
    el('div', { class: 'grid2' },
      conCsv(bloque('Cups, step by step', `Of the cups created in the range. Median size: ${ec.tamano ?? '—'} players. Left out for missing 2 days in a row: ${n(ec.fuera)}; brought back by the admin: ${n(ec.devueltos)} (D-347).`,
        lista(pasos.map(([l, v]) => bar(l, [seg(C_TORNEO, v)], ec.creadas, { detail: ec.creadas ? `${pctTxt(pctDe(v, ec.creadas))} of those created` : '' })), 'No cups created in this range.', 'bars')),
        'torneo-embudo', pasos.map(([paso, copas]) => ({ paso, copas }))),
      conCsv(bloque('Participation by cup day', 'Pink: played out of those who could, on closed days.',
        lista(ec.porDia.map(d => bar(`Day ${d.dia}`, [seg(C_TORNEO, d.jugado), seg('rgba(255,255,255,0.25)', d.esperado - d.jugado)], maxDia, { cifra: d.jugado, detail: pctTxt(pctDe(d.jugado, d.esperado)) })), 'No closed days yet.', 'bars')),
        'torneo-participacion', ec.porDia),
    ),
    bloqueAvisos(rango, now),
    porIdioma('Cups by language', 'The language chosen by whoever created the cup: everyone plays it in that language.', todas.reduce((m, c) => ({ ...m, [c.lang]: (m[c.lang] || 0) + 1 }), {})),
    bloque('Cups', 'Tap one for its standings.',
      filtros(ESTADOS.map(([v, l]) => [v, `${l} · ${todas.filter(c => es(c, v)).length}`]), S.filtroCopas, v => { S.filtroCopas = v; render(); }, 'Which cups to show'),
      lista(todas.filter(c => es(c, S.filtroCopas)).map(filaCopaLog), cargando || 'No such cups in this range.', 'log')),
    bloque('By game', 'Finished; grey = abandoned. Time is the median.',
      lista(rc.porJuego.map(m => bar(miniLabel(m.id), [seg(C_TORNEO, m.jugadas), seg('rgba(255,255,255,0.25)', m.abandonos)], maxM, {
        cifra: m.jugadas,
        detail: [
          m.promedio === null ? null : `average score ${m.promedio}/100`,
          m.medianaMs ? `typical time ${duracion(m.medianaMs)}` : null,
          m.abandonos ? `${n(m.abandonos)} unfinished` : null,
          `in ${n(m.copas)} cup${m.copas === 1 ? '' : 's'}`,
        ].filter(Boolean).join(' · '),
      })), cargando || 'No games played in this range.', 'bars')),
    bloque({ dia: 'Games per day', semana: 'Games per week', mes: 'Games per month' }[rango.grano], `Pacific days.${rango.grano === 'semana' ? ' The date is the Monday of each week.' : ''}`,
      lista(periodosM.map(d => bar(d.label, [seg(C_TORNEO, d.total)], maxMD)), 'Nothing yet.', 'bars')),
  ];
}

const AVISO_LABEL = {
  dia: '📅 The day opened', plazo: '⏳ Time is running out', final: '🏁 The Grand Final', fin: '🥇 The cup ended',
  insc: '✍️ Someone signed up (to the admin)', copas: '🎲 Days of several cups', prueba: '🧪 Test',
  // Uno al día (D-230)
  uaddia: '📅 One a Day: today\'s is out', uadracha: '🔥 One a Day: streak about to break', uadsemana: '📊 One a Day: your week', uadadios: '👋 One a Day: 30 days without playing',
};
const PWA_LABEL = { android: 'Android', ios: 'iPhone / iPad', otro: 'Other (computer)' };

/**
 * Los avisos al celular (D-233): si los manda el workflow, cuántos llegan, cuántos se tocan y
 * cuántos abren la app instalada. Mandados y vueltas son del sitio publicado; los tocados, del
 * entorno elegido.
 */
function bloqueAvisos(rango, now) {
  const a = avisosDelRango(ptDays(), { from: rango.from, to: rango.to });
  const p = S.push || {};
  const atrasada = S.push !== null && vueltaAtrasada(p.vuelta, now);
  const lat = latidoDelRango(p.dias, rango);
  const hueco = lat.maxHueco > 15;
  const tipos = [...AVISO_TIPOS, ...Object.keys({ ...a.mandados, ...a.tocados }).filter(k => !AVISO_TIPOS.includes(k))]
    .filter(k => a.mandados[k] || a.tocados[k]);
  const maxT = Math.max(0, ...tipos.map(k => Math.max(a.mandados[k] || 0, a.tocados[k] || 0)));
  const pwa = Object.entries(a.pwa).sort((x, y) => y[1] - x[1]);
  const maxP = Math.max(0, ...pwa.map(([, v]) => v));
  return bloque('🔔 Push notifications',
    'GitHub\'s heartbeat checks every 5 minutes and rebuilds Uno al día every hour (D-565). Longest gap: the most a notification waited for a round (night quiet aside). Pacific days. Sent: those the phone\'s push service accepted. Tapped: those that opened the app from the notification. In the bars, pink is tapped; cyan, sent and not tapped. UTC days.',
    el('div', { class: 'tiles' },
      tile(p.vivas ?? '—', 'phones with notifications', { info: 'live subscriptions in the last run' }),
      tile(a.totalMandados, 'notifications sent'),
      tile(porcentaje(a.totalTocados, a.totalMandados), `tapped · ${n(a.totalTocados)}`),
      tile(a.totalPwa, 'installed app opens'),
      tile(p.vuelta ? horaLabel(p.vuelta) : '—', `last run${p.vuelta ? ` · ${ago(p.vuelta, now)}` : ''}${atrasada ? ' · did the workflow turn off?' : ''}`, { hot: atrasada, info: atrasada ? 'GitHub disables scheduled workflows after 60 days without commits' : '' }),
      tile(lat.dias ? `${lat.maxHueco} min` : '—', `longest gap · ${n(lat.vueltas)} rounds${hueco ? ' · more than 15 min' : ''}`, { hot: hueco, info: `${n(lat.uad)} Uno al día rebuilds in ${lat.dias} day(s) with a record` }),
    ),
    el('div', { class: 'grid2' },
      el('div', {}, el('h3', { class: 'small' }, 'By type'),
        lista(tipos.map(k => bar(AVISO_LABEL[k] || k, [seg(C_TORNEO, a.tocados[k] || 0), seg(C_TOTAL, Math.max(0, (a.mandados[k] || 0) - (a.tocados[k] || 0)))], maxT, {
          cifra: a.mandados[k] || 0,
          detail: `${n(a.mandados[k] || 0)} sent · ${n(a.tocados[k] || 0)} tapped`,
        })), 'No notifications in this range.', 'bars')),
      el('div', {}, el('h3', { class: 'small' }, 'Installed app'),
        lista(pwa.map(([k, v]) => bar(PWA_LABEL[k] || k, [seg(C_IDIOMA, v)], maxP)), 'Nobody opened it from the icon in this range.', 'bars'))));
}

/** Una casilla de la grilla jugador × día de una copa. */
function casillaCelda(c) {
  const x2 = c.x2 ? el('small', { class: 'x2', title: c.comodin ? 'Wildcard day: counts double' : 'The final counts double' }, c.comodin ? '🃏 ×2' : '×2') : null;
  switch (c.tipo) {
    case 'jugo': return el('td', { class: 'c-jugo', title: `${c.s} of 100 in ${duracion(c.ms)}${c.pts !== null ? `, ${c.pts} points in the standings` : ''}` },
      el('b', {}, c.s), el('small', {}, duracion(c.ms)), c.pts !== null ? el('small', {}, `+${c.pts}`) : null, x2);
    case 'jugando': return el('td', { class: 'c-jugando', title: `Playing it: started at ${horaLabel(c.desde)}` }, '● playing', x2);
    case 'sin-terminar': return el('td', { class: 'c-sin', title: `Started at ${horaLabel(c.desde)} and did not finish` }, 'unfinished', x2);
    case 'abierto': return el('td', { class: 'c-abierto', title: 'The day is open and they have not started it yet' }, '…', x2);
    case 'no-jugo': return el('td', { class: 'c-no', title: 'The day closed without them playing it' }, '✗', x2);
    case 'no-debia': return el('td', { class: 'c-nada', title: 'Signed up after this day closed' }, '—');
    case 'anulado': return el('td', { class: 'c-nada', title: 'The admin ended the cup before this day' }, 'voided');
    default: return el('td', { class: 'c-futuro', title: 'Not open yet' }, '·', x2);
  }
}

const ICONO_EVENTO = { creada: '✨', inscripcion: '✍️', empezo: '▶️', termino: '✅', 'sin-terminar': '⏸', abrio: '📅', cerro: '🌙', fin: '🏁', comodin: '🃏', retiro: '🚪', cerrada: '🔒' };

/** Un evento de la historia de una copa, con la bandera junto al nombre de quien lo hizo. */
function filaEvento(L, e) {
  const p = e.pid ? L.players[e.pid] : null;
  const texto = p && e.texto.startsWith(p.name)
    ? [quien(p.name, paisDe(L, e.pid)), e.texto.slice(p.name.length)]
    : [e.texto];
  const detalle = [
    e.tipo === 'abrio' ? `plays ${miniLabel(e.juego)}` : e.juego && e.tipo !== 'cerro' ? miniLabel(e.juego) : null,
    e.tipo === 'termino' ? `${e.s} of 100 in ${duracion(e.ms)}` : null,
  ].filter(Boolean).join(' · ');
  return el('div', { class: 'evento' },
    el('span', { class: 'hora' }, e.at ? horaLabel(e.at) : '—'),
    el('span', { class: 'ico', 'aria-hidden': 'true' }, ICONO_EVENTO[e.tipo] || '·'),
    el('span', { class: 'que' }, ...texto, detalle ? el('small', {}, detalle) : null));
}

/** La ficha de una copa: cabecera, tabla, cada día y su historia. */
function vistaFichaCopa(code, now) {
  if (!S.torneosLoaded) return [migas([torneoLabel, 'torneo'], [code]), el('p', { class: 'empty' }, 'Loading the cups…')];
  const L = copaDe(code, S.torneos[code]);
  // Not in the period: read it on its own, once (D-473)
  if (!L && !(code in S.torneosSueltos) && S.user) {
    S.torneosSueltos[code] = null;
    copaSuelta(code).then(render);
    return [migas([torneoLabel, 'torneo'], [code]), el('p', { class: 'empty' }, 'Loading the cup…')];
  }
  if (!L) return [migas([torneoLabel, 'torneo'], [code]), ...titulo(code), el('p', { class: 'empty' }, `There is no cup with code ${code}. It may have been deleted.`)];
  const f = fichaCopa(L, now);
  const m = L.meta;
  const inscripcion = f.closed ? 'closed by the admin' : f.inscripcion ? `open until ${whenLabel(f.joinUntil ?? m.win[m.days].a)}` : 'closed';
  const cierra = f.abiertos.length ? f.abiertos.map(d => `day ${d}: ${whenLabel(m.win[d].b)}`).join(' · ') : null;
  // Una copa en alemán parte sus días a medianoche de Berlín: se dice, para que la hora del Pacífico no confunda
  const otraZona = m.tz && m.tz !== ZONA_PANEL ? ` · its days follow the time in ${tzLabel(m.tz.replace(/\//g, '__')).city}` : '';

  const cabecera = [
    migas([torneoLabel, 'torneo'], [f.name]),
    el('div', { class: 'ficha-titulo' },
      el('h2', { class: 'display display--md' }, code),
      el('span', { class: `estado estado--${f.estado}` }, estadoTexto(f)),
      f.lab ? el('span', { class: 'tag' }, 'lab') : null),
    datos([
      ['Name', f.name],
      ['Own link', f.alias ? `/${f.alias}` : null],
      ['Admin', quien(f.admin.name, f.admin.co)],
      ['Language', nombreDeIdioma(f.lang)],
      f.aud ? ['Audience', f.aud] : null,
      ['Days', `${f.days}, from ${inicioLabel(f.start)}${otraZona}`],
      ['Created', f.createdAt ? whenLabel(f.createdAt) : null],
      cierra ? ['Closes', cierra] : null,
      [f.estado === 'terminada' ? 'Ended' : 'Ends', whenLabel(m.end)],
      ['Sign-up', inscripcion],
      ['Players', [`${f.jugadores}`, ...(f.retirados.length ? [' · withdrawn: ', ...f.retirados.flatMap((r, i) => [i ? ', ' : '', quien(r.name, r.co)])] : [])]],
    ]),
    el('a', { class: 'btn btn--ghost btn--sm abrir', href: `../cup/?${f.alias || code}`, target: '_blank', rel: 'noopener' }, 'Open the cup ↗'),
  ];

  const TABS = [['tabla', 'Standings'], ['dias', 'Day by day'], ['historia', 'History']];
  const pestañas = el('div', { class: 'subtabs', role: 'tablist', 'aria-label': 'What to see of the cup' },
    ...TABS.map(([v, l]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(S.fichaTab === v), onClick: () => { S.fichaTab = v; render(); } }, l)));

  let cuerpo;
  if (S.fichaTab === 'dias') {
    const cab = el('tr', {}, el('th', { scope: 'col' }, 'Player'),
      ...f.dias.map(x => el('th', { scope: 'col', title: `${miniLabel(x.juego)} · opens ${whenLabel(x.a)} · closes ${whenLabel(x.b)}` },
        `Day ${x.d}`, el('br'), miniEmoji(x.juego), x.final ? ' 🏁' : '', el('br'),
        el('small', {}, x.estado === 'futuro' ? fechaLabel(x.a) : x.estado === 'anulado' ? 'voided' : `${x.jugaron}/${x.de}`))),
      el('th', { scope: 'col' }, 'Total'));
    const filas = f.grilla.map(j => el('tr', {}, el('th', { scope: 'row' }, quien(j.name, j.co)), ...j.casillas.map(casillaCelda), el('td', { class: 'c-total' }, n(j.total))));
    cuerpo = bloque('Day by day', 'Score, time and points. Hover for detail.',
      f.grilla.length ? el('div', { class: 'grilla' }, el('table', {}, el('thead', {}, cab), el('tbody', {}, ...filas))) : el('p', { class: 'empty' }, 'Nobody signed up yet.'),
      el('p', { class: 'muted small leyenda' }, '● playing now · unfinished: started and left no result · … the day is open · ✗ the day closed without them playing · — signed up later · ×2 counts double: the final or their wildcard 🃏'));
  } else if (S.fichaTab === 'historia') {
    const { eventos, sinHora } = f.historia;
    const grupos = [];
    for (const e of eventos) {
      const d = diaPanel(e.at);
      if (!grupos.length || grupos[grupos.length - 1].d !== d) grupos.push({ d, label: fechaLabel(e.at), evs: [] });
      grupos[grupos.length - 1].evs.push(e);
    }
    cuerpo = bloque('History', `Newest to oldest, in ${ZONA_NOMBRE}.`,
      eventos.length ? el('div', { class: 'historia' }, ...grupos.flatMap(g => [el('p', { class: 'dia-grupo' }, g.label), ...g.evs.map(e => filaEvento(L, e))])) : el('p', { class: 'empty' }, 'Nothing yet.'),
      sinHora.length ? el('div', { class: 'historia' }, el('p', { class: 'dia-grupo' }, 'No time'), el('p', { class: 'muted small' }, 'The database keeps these changes without the time they happened.'), ...sinHora.map(e => filaEvento(L, e))) : null);
  } else {
    cuerpo = bloque('Standings', 'As it will end up: includes the days players cannot see yet.',
      lista(f.grilla.map(j => el('div', { class: 'puesto' },
        el('span', { class: 'lugar' }, j.lugar ?? '—'),
        el('span', { class: 'nombre' }, quien(j.name, j.co), j.comodin ? el('small', {}, ` · wildcard on day ${j.comodin}`) : null),
        el('span', { class: 'pts' }, n(j.total), el('small', {}, ' pts')))), 'Nobody signed up yet.', 'tabla'));
  }
  return [...cabecera, pestañas, cuerpo];
}

/* ------------------------------------------------------------------ */
/* Juegos                                                              */
/* ------------------------------------------------------------------ */

/**
 * Uno al día (D-230): las partidas del modo `uno-al-dia` (de todos), y de quienes entraron con
 * jugador, cuántos jugaron, cuántos volvieron al día siguiente y a la semana, sus rachas y las
 * invitaciones aceptadas. Los avisos van en el bloque de avisos al celular, como `uad<tipo>`.
 */
function bloqueUnoAlDia(rango) {
  const u = unoAlDiaDelRango({ days: ptDays(), ...S.uad }, { from: rango.from, to: rango.to, hoy: pacificDay(Date.now()) });
  const periodos = groupDays(u.porDia, rango.grano);
  const maxD = Math.max(0, ...periodos.map(d => d.total));
  const juegos = Object.entries(u.porJuego).sort((a, b) => b[1] - a[1]);
  const maxJ = Math.max(0, ...juegos.map(([, v]) => v));
  const maxR = Math.max(0, ...u.tramos.map(([, v]) => v));
  const pct = p => (p === null ? '—' : `${p}%`);
  const de = base => (base ? ` · of ${n(base)} days` : '');
  return bloque('📅 One a Day',
    'Games are everyone\'s and each one counts when it starts. The other figures are only of those who signed in with their name and PIN. "Came back the next day" looks at played days whose next day has passed and counts how many also had the next one played; "after 7 days", the same with the seventh. Streaks count each player by their best streak, all time. UTC days.',
    el('div', { class: 'tiles' },
      tile(u.partidas, 'One a Day games'),
      tile(u.jugadores, 'players with name and PIN'),
      tile(pct(u.d1), `came back the next day${de(u.base.d1)}`),
      tile(pct(u.d7), `came back after 7 days${de(u.base.d7)}`),
      tile(u.aceptadas, 'invitations accepted'),
      tile(u.vistas, 'views of /today/'),
      tile(u.entradas, 'visits that came in through /today/', { info: 'a shared link, a notification or an invitation' }),
    ),
    el('div', { class: 'grid2' },
      el('div', {}, el('h3', { class: 'small' }, { dia: 'By day', semana: 'By week', mes: 'By month' }[rango.grano]),
        lista(periodos.map(d => bar(d.label, [seg(C_TORNEO, d.total)], maxD)), 'Nobody played One a Day in this range.', 'bars')),
      el('div', {}, el('h3', { class: 'small' }, 'By game'),
        lista(juegos.map(([id, v]) => bar(gameLabel(id), [seg(C_TORNEO, v)], maxJ)), 'Nothing yet.', 'bars'))),
    el('div', { class: 'grid2', style: 'margin-top:16px' },
      el('div', {}, el('h3', { class: 'small' }, 'What people do'), actividad(USO_UAD)),
      el('div', {}, el('h3', { class: 'small' }, 'Notifications'), actividad(AVISOS_UAD))),
    el('div', { style: 'margin-top:16px' }, el('h3', { class: 'small' }, 'Players by their best streak, all time'),
      lista(u.tramos.map(([label, v]) => bar(`🔥 ${label} ${label === '1' ? 'day' : 'days'}`, [seg(C_SIN_RED, v)], maxR)), 'Nobody with a streak yet.', 'bars')));

  function actividad(rotulos) {
    const filas = Object.entries(rotulos).map(([k, label]) => [label, u.eventos[k] || 0]);
    const max = Math.max(0, ...filas.map(([, v]) => v));
    return lista(filas.filter(([, v]) => v).map(([label, v]) => bar(label, [seg(C_IDIOMA, v)], max)), 'Nothing in this range.', 'bars bars--rotulo-largo');
  }
}

/** Qué cuenta cada señal de Uno al día (`uad/<evento>`, EVENTOS_UAD en stats.js), en el orden en que pasa. */
const USO_UAD = {
  boton: '📅 Tapped the button', dado: '🎲 Rolled the day\'s die', jugado: '✅ Finished today\'s', repite: '🔁 Replayed it',
  compartir: '📤 Shared it', otro: '🎲 Rolled for another game', invitar: '👋 Tapped Invite',
  invitacion: '✉️ Opened an invitation', aceptada: '🧊 Accepted (wildcard for the inviter)',
};
const AVISOS_UAD = {
  oferta: '🔔 Notifications offered', hora: '🕘 Picked a time', activos: '✅ Turned on',
  ahorano: '🙅 "Not now"', silencio: '🔕 Muted them',
};

/**
 * The offline games of one domain (D-210, D-348): Group gets vs. the phone and one phone, Individual
 * gets solo and One a Day, so each log matches the numbers above it. The Cup is not here.
 */
function sinRedRecientes(rango, dominio) {
  const todas = enRangoPt(localLog(S.days, { from: rango.from - 1, to: rango.to + 1 }), rango)
    .filter(p => esJuego(p.game) && (isIndividualMode(p.mode) ? 'individual' : 'grupo') === dominio);
  const visibles = S.sinRedTodas ? todas : todas.slice(0, SIN_RED_VISIBLES);
  return bloque('Offline games', NOTA_SIN_RED[dominio],
    lista(visibles.map(p => filaSinRedLog(p, { conJuego: true })), 'None in this range.', 'log'),
    todas.length > SIN_RED_VISIBLES ? el('button', { type: 'button', class: 'btn btn--ghost btn--sm mas', onClick: () => { S.sinRedTodas = !S.sinRedTodas; render(); } }, S.sinRedTodas ? 'Show fewer' : `Show all ${n(todas.length)}`) : null);
}

/** What each offline game says, and since when (D-140, D-210); a game's card lists all its modes. */
const NOTA_COMUN = 'Newest to oldest. With time since version 0.64.7 (D-140); with name and result since 0.99.2 (D-210). The name is the one the person already typed in the app; if they never set one, it shows "no name". With no ending, "at least" runs from the start to its last signal.';
const NOTA_SIN_RED = {
  grupo: `Vs. the phone and on one phone. ${NOTA_COMUN}`,
  individual: `Solo and One a Day. ${NOTA_COMUN}`,
  todas: `Vs. the phone, on one phone or solo. ${NOTA_COMUN}`,
};

/** Jugadores por partida y partidas por día: los mismos en la vista de juegos y en la ficha de uno. */
function graficosJuego(s, rango) {
  const players = Object.entries(s.byPlayers).sort((a, b) => Number(a[0]) - Number(b[0]));
  const maxP = Math.max(0, ...players.map(([, v]) => v));
  // Por día en los rangos cortos, por semana o por mes en los largos: 365 barras no se leen
  const periodos = groupDays(s.byDay, rango.grano);
  const maxDay = Math.max(0, ...periodos.map(d => d.total));
  return el('div', { class: 'grid2' },
    bloque('Players per game', null, lista(players.map(([k, v]) => bar(k === '1' ? '1 player' : `${k} players`, [seg(C_SIN_RED, v)], maxP)), 'Nothing yet.', 'bars')),
    bloque({ dia: 'By day', semana: 'By week', mes: 'By month' }[rango.grano],
      `${modeIcon(ROOM_MODE)} On two phones and, in yellow, offline. Pacific days.${rango.grano === 'semana' ? ' The date is the Monday of each week.' : ''}`,
      lista(periodos.map(d => bar(d.label, [segModo(ROOM_MODE, d.online), seg(C_SIN_RED, d.local)], maxDay)), 'Nothing yet.', 'bars')),
  );
}

/** La bitácora de salas jugadas del rango (D-79), de un juego o de todos. */
function bitacora(rango, game = null) {
  const filas = enRangoPt(roomLog(S.days, { from: rango.from - 1, to: rango.to + 1, soloJugadas: !S.logSolas }), rango).filter(f => !game || f.game === game);
  const { rows, page, pages, total, desde } = paginate(filas, { page: S.logPage, perPage: POR_PAGINA });
  S.logPage = page;
  return el('div', { class: 'panel', id: 'salas-jugadas' },
    el('p', { class: 'lead' }, game ? `${nombreJuego(game)} rooms` : 'Rooms played'),
    el('p', { class: 'muted small' }, `Those in the range, newest to oldest, in ${ZONA_NOMBRE}. Tap one to see its card. Test games run in the test environment: to see them, change the environment above.`),
    el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: S.logSolas || null, onChange: e => { S.logSolas = e.target.checked; S.logPage = 1; render(); } }), ' Include rooms nobody else ever joined'),
    lista(rows.map(filaSalaLog), S.logSolas ? 'No rooms in this range.' : 'No rooms played in this range.', 'log'),
    paginado(page, pages, desde, rows.length, total, k => (k === 1 ? 'room' : 'rooms'), p => { S.logPage = p; render(); }));
}

/** La ficha de un juego: sus modos, cuánta gente, cuánto duran sus salas, sus salas y sus partidas sin red. */
function vistaFichaJuego(id) {
  const rango = rangeOf(S.range);
  const nombre = gameLabel(id);
  const s = summarize(ptDays(), { from: rango.from, to: rango.to, incluye: g => g === id });
  MODOS = s.modes;
  const fila = s.byGame[id] || { total: 0 };
  const salas = enRangoPt(roomLog(S.days, { from: rango.from - 1, to: rango.to + 1, soloJugadas: true }), rango).filter(f => f.game === id);
  const durTipica = mediana(salas.filter(f => f.durMs).map(f => f.durMs));
  const sinRed = enRangoPt(localLog(S.days, { from: rango.from - 1, to: rango.to + 1, game: id }), rango);
  const modos = MODOS.filter(m => fila[m]);
  const maxM = Math.max(0, ...modos.map(m => fila[m]));
  const visibles = S.sinRedTodas ? sinRed : sinRed.slice(0, SIN_RED_VISIBLES);
  const modoDe = m => (MODES[m] ? `${modeIcon(m)} ${MODES[m].label}` : m);

  return [
    migas(['👥 Group', 'grupo'], [nombre]),
    ...titulo(`${nombre} · ${tituloRango()}`, `Counts go by Pacific day; times, in ${ZONA_NOMBRE}.`),
    el('div', { class: 'tiles' },
      tile(fila.total, 'games started'),
      tile(s.online, 'on two phones'),
      tile(s.local, 'offline'),
      tile(s.sinRival, 'rooms with no opponent'),
      tile(durTipica ? minutos(durTipica) : '—', 'typical length of rooms that finished', { info: 'from creation until someone won: includes waiting for the opponent' }),
    ),
    el('div', { class: 'grid2' },
      bloque('By mode', null, lista(modos.map(m => bar(modoDe(m), [segModo(m, fila[m])], maxM)), 'Nothing in this range.', 'bars')),
      porIdioma('In which language', 'Once per player in each room and once per offline game. Recorded since D-211.', idiomasDelRango(ptDays(), { from: rango.from, to: rango.to, incluye: g => g === id }))),
    graficosJuego(s, rango),
    bitacora(rango, id),
    bloque('Offline games', NOTA_SIN_RED.todas,
      lista(visibles.map(p => filaSinRedLog(p)), 'None in this range.', 'log'),
      sinRed.length > SIN_RED_VISIBLES ? el('button', { type: 'button', class: 'btn btn--ghost btn--sm mas', onClick: () => { S.sinRedTodas = !S.sinRedTodas; render(); } }, S.sinRedTodas ? 'Show fewer' : `Show all ${n(sinRed.length)}`) : null),
  ];
}

/** La ficha de una sala: lo que quedó registrado y, si sigue viva, lo que está pasando. */
function vistaSala(code, dia, now) {
  const day = dia ? Number(dia) : null;
  const reg = salaDe(S.days, code, day);
  // Una sala viva se muestra aunque sea de otro entorno: la ficha la pidió por su código
  const { propias, ajenas } = salasVivas(now);
  const viva = (!day || day >= dayOf(now) - 1) ? [...propias, ...ajenas].find(r => r.code === code) || null : null;
  const game = reg?.game || viva?.game || null;
  const pasos = [['👥 Group', 'grupo'], ...(game ? [[gameLabel(game), 'juego', [game]]] : []), [`Room ${code}`]];
  if (!S.daysLoaded) return [migas(...pasos), el('p', { class: 'empty' }, 'Loading…')];
  if (!reg && !viva) return [migas(...pasos), ...titulo(code), el('p', { class: 'empty' }, `There is no room ${code} in ${envLabel(S.env)} in ${rangeOf(S.range).titulo.toLowerCase()}. Try a longer range or the other environment.`)];

  const jugadores = reg?.players?.length ? reg.players : (viva?.players || []);
  const enLinea = role => viva?.players.find(p => p.role === role)?.online;
  const ganador = reg?.winner ? quien(reg.winnerName, reg.players.find(p => p.role === reg.winner)?.co) : reg?.empate ? '🤝 Tie' : null;
  return [
    migas(...pasos),
    el('div', { class: 'ficha-titulo' },
      el('h2', { class: 'display display--md' }, code),
      el('span', { class: `estado ${viva ? 'estado--en-curso' : 'estado--terminada'}` }, viva ? 'alive' : 'closed'),
      reg?.v ? el('span', { class: 'tag' }, `v${reg.v}`) : null),
    datos([
      ['Game', game ? enlace('juego', [game], {}, gameLabel(game)) : '?'],
      ['Language', (reg?.langs?.length ? reg.langs : (viva?.players || []).map(p => p.lang).filter(Boolean)).map(nombreDeIdioma).filter((x, i, a) => a.indexOf(x) === i).join(' and ') || 'no data (before D-211)'],
      ['Created', whenLabel(reg?.at || viva.createdAt)],
      reg?.endAt ? ['Ended', whenLabel(reg.endAt)] : null,
      reg?.durMs ? ['Lasted', minutos(reg.durMs)] : null,
      ['Won', ganador ?? (viva ? 'still playing' : 'no record')],
      viva ? ['Moves', n(viva.jugadas)] : null,
      viva ? ['Chat', chatDe(viva.chat)] : null,
      viva ? ['Last move', viva.lastPlayAt ? ago(viva.lastPlayAt, now) : 'none'] : null,
    ]),
    bloque('Players', null, lista(jugadores.map(p => el('div', { class: 'puesto' },
      el('span', { class: 'lugar' }, p.role),
      el('span', { class: 'nombre' }, quien(p.name, p.co), ' ', idiomaTag(p.lang)),
      el('span', { class: 'pts' }, viva ? (enLinea(p.role) ? el('span', { class: 'on-txt' }, '● connected') : 'disconnected') : reg?.winner === p.role ? '🏆' : ''))), 'No players.', 'tabla')),
    el('p', { class: 'muted small' }, viva
      ? 'The room is still alive: it deletes itself after half an hour without activity. Of the chat only the number of messages is counted.'
      : 'The room is already deleted. What remains is the game, the names, each phone\'s country, the version and who won (D-79). Moves and chat are counted only while it is alive.'),
  ];
}

/* ------------------------------------------------------------------ */
/* Tráfico del sitio (D-208)                                           */
/* ------------------------------------------------------------------ */
/**
 * Una página por su carpeta, con el nombre del juego que vive ahí: el registro dice la carpeta de
 * cada juego (`path`) y de cada juego suelto (`slug`), así que uno nuevo se nombra solo (C-16).
 */
function paginaLabel(p) {
  if (p === 'inicio') return '🏠 Home';
  if (p === 'labs') return '🧪 Lab';
  const g = GAMES.find(x => x.path === `${p}/`);
  if (g) return gameLabel(g.id);
  const s = SUELTOS.find(x => x.slug === p);
  if (s) return `${s.emoji} ${s.name[PANEL_LANG] || s.name.es}`;
  return `/${p}/`;
}

/** Cómo se llama un canal: la marca que la app pone en lo que comparte, o la que vino en el enlace. */
const canalLabel = k => (k === 'link' ? '🔗 Link shared from the app' : k);
const porcentaje = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');

/** What was shared and how many visits the shared links brought (D-348). */
function bloqueCompartidos(rango) {
  const sg = senales(ptDays(), rango);
  const t = trafico(ptDays(), rango);
  const que = Object.entries(sg.comparte).sort((a, b) => b[1] - a[1]);
  const max = Math.max(0, ...que.map(([, v]) => v));
  const llegan = t.via.link || 0;
  return conCsv(bloque('What gets shared', `Shares completed. Each one brought ${sg.compartidos ? (llegan / sg.compartidos).toLocaleString(LOCALE, { maximumFractionDigits: 2 }) : '—'} visits with the link\'s mark: the viral factor.${sg.appOmitidos ? ` Note: ${sg.appOmitidos} ${SHARES_APP_NOTE}.` : ''}`,
    lista(que.map(([k, v]) => bar(k, [seg(C_TORNEO, v)], max)), 'Nothing shared in this range.', 'bars')), 'compartidos', que.map(([k, v]) => ({ que: k, veces: v })));
}

function vistaTrafico(now) {
  const rango = rangeOf(S.range);
  const t = trafico(ptDays(), { from: rango.from, to: rango.to });
  const hoy = trafico(ptDays(), { from: pacificDay(now), to: pacificDay(now) });
  const nota = 'Visits to the site, whether they play or not. A visit is a tab: it counts once, on the page where it started, and each page it opens afterwards adds a view. No IP, no cookies and no identifying anyone: of where it came from only the domain is kept. UTC days.';
  if (t.desde === null) {
    return [...titulo(`📈 Traffic · ${tituloRango()}`, nota),
      el('p', { class: 'empty' }, S.daysLoaded ? 'No visits recorded in this range yet: counting started with D-208. Games and The Cup are in their sections.' : 'Loading…')];
  }
  const periodos = groupDays(t.porDia, rango.grano);
  const maxD = Math.max(0, ...periodos.map(d => d.visitas));
  const origenes = top(origenesAgrupados(t.ref), 15);
  const maxO = Math.max(0, ...origenes.map(([, v]) => v));
  // Bajo cada origen, los dominios que junta: "Google" puede ser google.cl y google.com
  const dominiosDe = nombre => Object.keys(t.ref).filter(k => origenLabel(k) === nombre && k !== 'directo').map(k => k.replace(/_/g, '.')).join(', ');
  const canales = top(t.via, 10);
  const maxC = Math.max(0, ...canales.map(([, v]) => v));
  const paginas = Object.entries(t.paginas).sort((a, b) => b[1].entradas - a[1].entradas || b[1].vistas - a[1].vistas);
  const maxP = Math.max(0, ...paginas.map(([, p]) => p.vistas));
  const disp = top(t.disp, 5);
  const maxDi = Math.max(0, ...disp.map(([, v]) => v));
  const ret = [['nueva', 'First time'], ['vuelve', 'Had come before']].map(([k, l]) => [l, t.retorno[k] || 0]);
  const maxR = Math.max(0, ...ret.map(([, v]) => v));
  const paises = top(t.pais, 15);
  const maxPa = Math.max(0, ...paises.map(([, v]) => v));
  const C_JUEGAN = 'var(--lime)';

  return [
    ...titulo(`📈 Traffic · ${tituloRango()}`, nota),
    t.desde > rango.from ? el('p', { class: 'muted small' }, `Counted since ${dayLabel(t.desde)}: no visits are recorded before that.`) : null,
    el('div', { class: 'tiles' },
      tile(t.visitas, 'visits'),
      tile(t.vistas, `pages viewed · ${t.visitas ? (t.vistas / t.visitas).toLocaleString(LOCALE, { maximumFractionDigits: 1 }) : '—'} per visit`),
      tile(porcentaje(t.juegan, t.visitas), `went on to play · ${n(t.juegan)} visits`, { info: 'started a game or a cup game' }),
      tile(porcentaje(t.retorno.nueva || 0, t.visitas), 'first-time visits', { info: 'a mark in the browser: it identifies nobody' }),
      tile(hoy.visitas, 'visits today (Pacific day)'),
    ),
    bloque({ dia: 'Visits per day', semana: 'Visits per week', mes: 'Visits per month' }[rango.grano],
      `In green, those that went on to play.${rango.grano === 'semana' ? ' The date is the Monday of each week.' : ''}`,
      lista(periodos.map(d => bar(d.label, [seg(C_JUEGAN, d.juegan), seg(C_TOTAL, Math.max(0, d.visitas - d.juegan))], maxD, { cifra: d.visitas })), 'Nothing yet.', 'bars')),
    el('div', { class: 'grid2' },
      bloque('Where they come from', 'Chat apps hide the source: they fall under "Direct or no data".',
        lista(origenes.map(([k, v]) => bar(k, [seg(C_TOTAL, v)], maxO, { sub: dominiosDe(k) })), 'Nothing yet.', 'bars')),
      bloque('Through which link', 'Visits from shared links (?from=). Green: went on to play.',
        lista(canales.map(([k, v]) => { const j = Math.min(v, t.viaJuegan?.[k] || 0); return bar(canalLabel(k), [seg(C_JUEGAN, j), seg(C_TORNEO, v - j)], maxC, { cifra: v, detail: `${porcentaje(j, v)} went on to play` }); }), 'No marked visits in this range.', 'bars'),
        t.visitas ? el('p', { class: 'muted small', style: 'margin-top:8px' }, `Unmarked: ${n(Math.max(0, t.visitas - canales.reduce((k, [, v]) => k + v, 0)))} visits.`) : null),
    ),
    bloque('Pages', 'Views, visits that started there, and those that went on to play.',
      lista(paginas.map(([k, p]) => bar(paginaLabel(k), [seg(C_TOTAL, p.vistas)], maxP, {
        detail: p.entradas ? `${n(p.entradas)} visit${p.entradas === 1 ? '' : 's'} started here · ${porcentaje(p.juegan, p.entradas)} went on to play` : 'no visit started here',
      })), 'Nothing yet.', 'bars')),
    el('div', { class: 'grid2' },
      bloque('Device', null, lista(disp.map(([k, v]) => bar(k.charAt(0).toUpperCase() + k.slice(1), [seg(C_IDIOMA, v)], maxDi)), 'Nothing yet.', 'bars')),
      bloque('First time or returning', 'Per visit. "Had come before" comes from a mark the browser keeps; whoever clears their data or uses private mode counts as first time.',
        lista(ret.map(([l, v]) => bar(l, [seg(C_IDIOMA, v)], maxR)), 'Nothing yet.', 'bars')),
    ),
    bloqueCompartidos(rango),
    bloque('Country of visits', 'From the phone\'s time zone, as in rooms (D-79).',
      lista(paises.map(([k, v]) => bar(`${flagOf(k)} ${nombreDePais(k)}`.trim(), [seg(C_TORNEO, v)], maxPa)), 'Nothing yet.', 'bars')),
  ];
}

/* ------------------------------------------------------------------ */
/* Audiencia                                                           */
/* ------------------------------------------------------------------ */
function vistaAudiencia(now) {
  const today = pacificDay(now);
  const rango = rangeOf(S.range);
  const s = summarize(playerDays(), { from: rango.from, to: rango.to, incluye: esJuego });
  const hoy = summarize(playerDays(), { from: today, to: today, incluye: esJuego });
  const todo = summarize(ptDays(), { from: rango.from, to: rango.to });
  const rc = resumenCopas(playerCups(), rango, now);
  const miniHoy = rc.porDia.find(d => d.day === today)?.total || 0;

  const tipos = [[torneoLabel, C_TORNEO, rc.jugadas, 'games played', ir('torneo')], ['🎲 Other games', C_TOTAL, s.partidas, 'games', ir('grupo')]];
  const maxT = Math.max(0, ...tipos.map(t => t[2]));
  const juntos = s.byDay.map((d, i) => ({ day: d.day, juegos: d.total, torneo: rc.porDia[i]?.total || 0 }));
  const periodosT = groupDays(juntos, rango.grano);
  const maxK = Math.max(0, ...periodosT.map(d => d.juegos + d.torneo));
  const origin = top(todo.origin, 15);
  const maxO = Math.max(0, ...origin.map(([, v]) => v));
  const paises = top(paisesDelRango(playerDays(), { from: rango.from, to: rango.to, incluye: esJuego }), 15);
  const maxPa = Math.max(0, ...paises.map(([, v]) => v));
  const lang = top(todo.lang, 10);
  const maxL = Math.max(0, ...lang.map(([, v]) => v));
  // El del navegador dice de dónde es la persona; este dice en cuál prefiere jugar (D-46)
  const appL = ordenIdiomas(top(todo.applang, 10));
  const maxA = Math.max(0, ...appL.map(([, v]) => v));
  const maxH = Math.max(1, ...todo.hour);

  return [
    ...titulo(`🌎 Audience · ${tituloRango()}`, 'Pacific days (before Nov 16, 2026 browsers and visits were counted by UTC day).'),
    el('div', { class: 'tiles' },
      tile(s.partidas, 'games started', { href: ir('grupo') }),
      tile(rc.jugadas, `${torneoNombre} games`, { href: ir('torneo') }),
      tile(rc.copas, 'active cups', { href: ir('torneo') }),
      tile(todo.devices, 'phone joins to a game'),
      tile(hoy.partidas + miniHoy, 'games and cup games today'),
    ),
    el('div', { class: 'grid2' },
      bloque('Tournament and other games', 'A tournament game is one player\'s game on one day of their cup.',
        lista(tipos.map(([label, color, v, sub, href]) => bar(label, [seg(color, v)], maxT, { sub, href })), 'Nothing yet.', 'bars')),
      bloque({ dia: 'By day', semana: 'By week', mes: 'By month' }[rango.grano],
        `Cyan, games; pink, ${torneoNombre} games.${rango.grano === 'semana' ? ' The date is the Monday of each week.' : ''}`,
        lista(periodosT.map(d => bar(d.label, [seg(C_TOTAL, d.juegos), seg(C_TORNEO, d.torneo)], maxK)), 'Nothing yet.', 'bars')),
    ),
    el('div', { class: 'grid2' },
      bloque('From where', 'The phone\'s time zone. It counts each time a phone started or joined a game: the same phone adds once per game, so these are not distinct people.',
        lista(origin.map(([k, v]) => { const { city, region } = tzLabel(k); return bar(city, [seg(C_TOTAL, v)], maxO, { sub: region }); }), 'Nothing yet.', 'bars')),
      bloque('Country of room players', 'Once per player per room, from the phone\'s time zone.',
        lista(paises.map(([k, v]) => bar(`${flagOf(k)} ${nombreDePais(k)}`.trim(), [seg(C_TORNEO, v)], maxPa)), 'Nothing yet.', 'bars')),
    ),
    el('div', { class: 'grid2' },
      bloque('Browser language', null, lista(lang.map(([k, v]) => bar(k === 'desconocido' ? 'No language' : k, [seg(C_IDIOMA, v)], maxL)), 'Nothing yet.', 'bars')),
      bloque('Language chosen to play', null, lista(appL.map(([k, v]) => bar(nombreDeIdioma(k), [seg(C_IDIOMA, v)], maxA)), 'Nothing yet.', 'bars')),
    ),
    bloque('What time people play', 'Local time of each phone.',
      el('div', { class: 'hours' }, ...todo.hour.map((v, h) => el('div', { class: 'h', style: `height:${Math.max(2, (v / maxH) * 100)}%`, title: `${h}:00 · ${n(v)}`, 'data-h': h % 6 === 0 ? h : null })))),
    bloque('Firebase quota', 'Real usage is in the Firebase console. Free up to ~10 GB/month:',
      el('a', { class: 'btn btn--ghost btn--sm', href: 'https://console.firebase.google.com/project/juegos-de-salon/database/juegos-de-salon-default-rtdb/usage', target: '_blank', rel: 'noopener' }, 'Usage in Firebase ↗')),
  ];
}

/* ------------------------------------------------------------------ */
/* Screens: which viewport sizes play (screen-bands.js)                */
/* ------------------------------------------------------------------ */
const svgEl = (tag, attrs = {}) => { const x = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) x.setAttribute(k, v); return x; };
const C_ANCHO = { w320: 'var(--red)', w360: 'var(--pink-deep)', w375: 'var(--pink)', w400: 'var(--orange)', w430: 'var(--yellow)', w600: 'var(--lime)', w900: 'var(--cyan)', w1200: 'var(--purple)' };
/** Below this share over the range, a band is not worth a design of its own. */
const RARO = 0.01;

function vistaPantallas() {
  const rango = rangeOf(S.range);
  const p = pantallas(ptDays(), { from: rango.from, to: rango.to });
  const nota = 'The browser window of each visit, counted once on its first page, in CSS pixels: what the page really has, with the browser\'s bars already out. Only the band is kept, never the exact size. UTC days, like Traffic. For the whole history pick "1 year" or "This year".';
  if (p.desde === null) {
    return [...titulo(`📱 Screens · ${tituloRango()}`, nota),
      el('p', { class: 'empty' }, S.daysLoaded ? 'No screens recorded in this range yet: counting started on 2026-11-16, before that there is no record.' : 'Loading…'),
      bloque('The bands', 'What each band holds, with real phones in it.', tablaBandas({}, 0))];
  }
  const pct = (v, t = p.total) => (t ? `${(v / t * 100).toLocaleString(LOCALE, { maximumFractionDigits: v / t < 0.1 ? 1 : 0 })}%` : '—');
  // The bands that together hold 80% of visits, from the most used: what to test first
  const orden = WIDTH_BANDS.filter(b => p.ancho[b.id]).sort((a, b) => p.ancho[b.id] - p.ancho[a.id]);
  const prioridad = []; let acum = 0;
  for (const b of orden) { if (acum >= 0.8 * p.total) break; prioridad.push(b); acum += p.ancho[b.id]; }
  const raros = WIDTH_BANDS.filter(b => (p.ancho[b.id] || 0) < RARO * p.total);
  const periodos = groupDays(p.porDia, rango.grano);
  const leyenda = el('p', { class: 'muted small leyenda' }, ...WIDTH_BANDS.flatMap((b, i) => [i ? ' · ' : '', el('span', { style: `color:${C_ANCHO[b.id]}` }, '■'), ` ${b.label}`]));
  const maxH = Math.max(0, ...HEIGHT_BANDS.map(b => p.alto[b.id] || 0));
  return [
    ...titulo(`📱 Screens · ${tituloRango()}`, nota),
    p.desde > rango.from ? el('p', { class: 'muted small' }, `Counted since ${dayLabel(p.desde)}: no screens are recorded before that.`) : null,
    el('div', { class: 'tiles' },
      tile(p.total, 'visits with their screen'),
      tile(`${prioridad.length} of ${WIDTH_BANDS.length}`, `width bands hold ${pct(acum)} of visits: test these first (★ below)`),
      tile(pct(p.orient.h || 0), 'played sideways'),
      tile(`${raros.length} of ${WIDTH_BANDS.length}`, `width bands under ${RARO * 100}% each: not worth a design of their own (greyed below)`),
    ),
    bloque('Width curve', 'Visits along real pixels (log scale), each block\'s area its share. Shaded: the middle 80%. ▲ the most common width. Dashed: our 320 px floor. Tap a block to find its row below. The table: how narrow a design must go to cover 50, 80, 90 or 99% of visits (by whole bands, so it covers at least that).',
      curvaAnchos(p.ancho, p.total)),
    bloque('Width', 'Share of visits per band, and from the narrowest up how many a design for that width and wider would leave out.',
      tablaBandas(p.ancho, p.total, new Set(prioridad.map(b => b.id)))),
    bloque({ dia: 'Width per day', semana: 'Width per week', mes: 'Width per month' }[rango.grano],
      `Each bar is 100% of that period's visits, split by width band; the number is the visits.${rango.grano === 'semana' ? ' The date is the Monday of each week.' : ''}`,
      leyenda,
      lista(periodos.filter(d => d.total).map(d => bar(d.label, WIDTH_BANDS.map(b => ({ color: C_ANCHO[b.id], value: (d[b.id] || 0) / d.total * 100, title: `${b.label}: ${pct(d[b.id] || 0, d.total)}` })), 100, { cifra: d.total })), 'Nothing yet.', 'bars')),
    el('div', { class: 'grid2' },
      bloque('Height', 'What is left for the page: below 640 px a start button low on the screen may need scrolling (U-39).',
        lista(HEIGHT_BANDS.map(b => bar(b.label, [seg(C_TOTAL, p.alto[b.id] || 0)], maxH, { detail: `${pct(p.alto[b.id] || 0)} · ${b.eg}` })), 'Nothing yet.', 'bars')),
      bloque('Width × height', 'Share of all visits in each pair: where the screens really are.', tablaCruce(p, pct)),
    ),
  ];
}

/** The width bands as a density curve over real pixels, log scale: area = share of visits. */
function curvaAnchos(ancho, total) {
  const X0 = 300, X1 = 2000, W = 420, H = 190, T = 30, B = 30, PAD = 10;
  const lx = v => PAD + (Math.log(v / X0) / Math.log(X1 / X0)) * (W - 2 * PAD);
  const tramos = WIDTH_BANDS.map((b, i) => {
    const lo = Math.max(X0, b.min), hi = WIDTH_BANDS[i + 1]?.min ?? X1;
    const share = total ? (ancho[b.id] || 0) / total : 0;
    return { b, lo, hi, share, dens: share / Math.log(hi / lo) };
  });
  const maxD = Math.max(1e-9, ...tramos.map(t => t.dens));
  const ly = d => T + (H - T - B) * (1 - d / maxD);
  // A width at a cumulative share, spread evenly (on the log axis) inside its band
  const pctl = q => { let a = 0; for (const t of tramos) { if (t.share && a + t.share >= q) return t.lo * (t.hi / t.lo) ** ((q - a) / t.share); a += t.share; } return X1; };
  const svg = svgEl('svg', { class: 'pant-curva', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': 'Distribution of visits by screen width' });
  const p10 = pctl(0.1), p90 = pctl(0.9);
  svg.append(svgEl('rect', { class: 'pant-curva-80', x: lx(p10), y: T - 14, width: lx(p90) - lx(p10), height: H - B - T + 14 }));
  const t80 = svgEl('text', { class: 'pant-curva-txt', x: lx(p90) - 4, y: T + 12, 'text-anchor': 'end' }); t80.textContent = `80%: ${Math.round(p10)}–${Math.round(p90)} px`; svg.append(t80);
  for (const t of tramos) {
    const r = svgEl('rect', { class: `pant-curva-b${t.share < RARO ? ' pant-raro' : ''}`, 'data-band': t.b.id, x: lx(t.lo) + 0.5, y: ly(t.dens), width: Math.max(0, lx(t.hi) - lx(t.lo) - 1), height: H - B - ly(t.dens), fill: C_ANCHO[t.b.id] });
    const ti = svgEl('title', {}); ti.textContent = `${t.b.label}: ${(t.share * 100).toFixed(1)}%`; r.append(ti);
    r.addEventListener('click', () => {
      document.querySelectorAll('table.pant tr.pant-foco').forEach(x => x.classList.remove('pant-foco'));
      const fila = document.querySelector(`table.pant tr[data-band="${t.b.id}"]`);
      if (fila) { fila.classList.add('pant-foco'); fila.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
    svg.append(r);
  }
  // A smooth line through the middle of each band's top
  const pts = tramos.map(t => [lx(Math.sqrt(t.lo * t.hi)), ly(t.dens)]);
  pts.unshift([lx(X0), H - B]); pts.push([lx(X1), pts.at(-1)[1]]);
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2; d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`; }
  svg.append(svgEl('path', { class: 'pant-curva-l', d }));
  // The peak
  const top = tramos.reduce((a, t) => (t.dens > a.dens ? t : a));
  const tp = svgEl('text', { class: 'pant-curva-txt pant-curva-pico', x: Math.min(W - 60, Math.max(60, lx(Math.sqrt(top.lo * top.hi)))), y: ly(top.dens) - 4, 'text-anchor': 'middle' });
  tp.textContent = `▲ ${top.b.label} · ${Math.round(top.share * 100)}%`; if (top.share) svg.append(tp);
  // The 320 px floor
  svg.append(svgEl('line', { class: 'pant-curva-min', x1: lx(320), x2: lx(320), y1: T, y2: H - B }));
  // Axis
  svg.append(svgEl('line', { class: 'pant-curva-eje', x1: PAD, x2: W - PAD, y1: H - B, y2: H - B }));
  for (const v of [320, 390, 600, 900, 1200, 1920]) {
    svg.append(svgEl('line', { class: 'pant-curva-eje', x1: lx(v), x2: lx(v), y1: H - B, y2: H - B + 4 }));
    const tx = svgEl('text', { class: 'pant-curva-txt', x: lx(v), y: H - B + 16, 'text-anchor': 'middle' }); tx.textContent = v; svg.append(tx);
  }
  return el('div', { class: 'pant-curva-caja' }, svg, total ? tablaCobertura(tramos) : null);
}

/** For each coverage target, the narrowest band a design must still fit so that share of visits (or more) is covered. */
function tablaCobertura(tramos) {
  const f = v => `${(v * 100).toLocaleString(LOCALE, { maximumFractionDigits: 1 })}%`;
  const filas = [0.5, 0.8, 0.9, 0.99].map(meta => {
    let cubre = 0, banda = tramos[0];
    for (let i = tramos.length - 1; i >= 0; i--) { cubre += tramos[i].share; banda = tramos[i]; if (cubre >= meta - 1e-9) break; }
    return el('tr', {},
      el('th', { scope: 'row' }, `P${Math.round(meta * 100)}`),
      el('td', { class: 'num', title: banda.b.label }, el('span', { style: `color:${C_ANCHO[banda.b.id]}` }, '■ '), banda.b.min ? `${banda.b.min} px` : '320 px'),
      el('td', { class: 'num' }, f(Math.min(1, cubre))));
  });
  return el('div', { class: 'pant-scroll' }, el('table', { class: 'pant pant-cobertura' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Cover'), el('th', { class: 'num', title: 'Design down to this width: the narrowest band it must still fit' }, 'Down to'), el('th', { class: 'num' }, 'Covered'))),
    el('tbody', {}, ...filas)));
}

/** Every width band with its examples; with counts, its share and the share left out below it. */
function tablaBandas(ancho, total, primero = new Set()) {
  let debajo = 0;
  const filas = WIDTH_BANDS.map(b => {
    const v = ancho[b.id] || 0;
    const fuera = total ? `${(debajo / total * 100).toLocaleString(LOCALE, { maximumFractionDigits: 1 })}%` : '';
    debajo += v;
    const share = total ? v / total : 0;
    return el('tr', { 'data-band': b.id, class: total && share < RARO ? 'pant-raro' : null },
      el('th', { scope: 'row' }, el('span', { style: `color:${C_ANCHO[b.id]}` }, '■ '), b.label, primero.has(b.id) ? el('span', { title: 'Test this first: among the bands that hold 80% of visits' }, ' ★') : null),
      el('td', {}, b.eg),
      total ? el('td', { class: 'num' }, n(v)) : null,
      total ? el('td', { class: 'num' }, el('span', { class: 'pant-barra', style: `width:${(share * 4).toFixed(2)}rem;background:${C_ANCHO[b.id]}` }), ` ${(share * 100).toLocaleString(LOCALE, { maximumFractionDigits: share < 0.1 ? 1 : 0 })}%`) : null,
      total ? el('td', { class: 'num' }, fuera) : null);
  });
  return el('div', { class: 'pant-scroll' }, el('table', { class: 'pant' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Width'), el('th', {}, 'Phones in it'),
      total ? el('th', { class: 'num' }, 'Visits') : null, total ? el('th', { class: 'num' }, 'Share') : null,
      total ? el('th', { class: 'num', title: 'Visits on narrower screens than this band: who a design starting here would leave out' }, 'Narrower') : null)),
    el('tbody', {}, ...filas)));
}

/** The width × height cross, each cell its share of all visits; empty cells stay blank. */
function tablaCruce(p, pct) {
  const max = Math.max(1, ...Object.values(p.cruce));
  return el('div', { class: 'pant-scroll' }, el('table', { class: 'pant pant-cruce' },
    el('thead', {}, el('tr', {}, el('th', {}, ''), ...HEIGHT_BANDS.map(h => el('th', { class: 'num' }, h.label)))),
    el('tbody', {}, ...WIDTH_BANDS.filter(w => p.ancho[w.id]).map(w => el('tr', {},
      el('th', { scope: 'row' }, w.label),
      ...HEIGHT_BANDS.map(h => { const v = p.cruce[`${w.id}|${h.id}`] || 0; return el('td', { class: 'num', style: v ? `background:color-mix(in srgb, var(--cyan) ${Math.round(v / max * 60)}%, transparent)` : null, title: v ? `${n(v)} visits` : null }, v ? pct(v) : ''); }))))));
}

/* ------------------------------------------------------------------ */
/* Salud: lo que le falla a quien juega (D-251)                        */
/* ------------------------------------------------------------------ */
const TIPO_FALLA = {
  arranque: ['⛔', 'Did not start', 'after 20 s the page had not loaded its modules'],
  recurso: ['📦', 'A file did not load', 'a script or a stylesheet did not arrive'],
  js: ['💥', 'Error', 'an uncaught error'],
  promesa: ['⚠️', 'Rejected promise', 'an unhandled rejected promise'],
};
const C_TRAMO = { s1: 'var(--lime)', s3: 'var(--cyan)', s6: 'var(--yellow)', s10: 'var(--pink)', mas: 'var(--purple)' };
const listaDe = (obj, label, max = 4) => {
  const pares = top(obj, 50);
  const vistos = pares.slice(0, max).map(([k, v]) => `${label(k)}${pares.length > 1 ? ` (${n(v)})` : ''}`);
  return vistos.join(', ') + (pares.length > max ? ` and ${pares.length - max} more` : '');
};

/** Un error, juntado por qué es: dónde, en qué páginas, en qué navegadores y versiones, y cuándo. */
/**
 * The vigía writes what failed to load in Spanish (`vigia.js`, stored as data): read in English here,
 * old records included (D-350). "módulo que no cargó (el de la página)" → "module that did not load (the page's own)".
 */
const RECURSO_EN = { 'módulo': 'module', script: 'script', 'hoja de estilos': 'stylesheet' };
const mensajeEn = m => String(m || '').replace(/^(módulo|script|hoja de estilos) que no cargó( \(el de la página\))?$/,
  (_, tipo, propio) => `${RECURSO_EN[tipo]} that did not load${propio ? " (the page's own)" : ''}`).replace(/^\(sin detalle\)$/, '(no detail)');

function filaError(g) {
  const [ico, nombre] = TIPO_FALLA[g.k] || ['·', g.k];
  const dias = g.primero === g.ultimo ? dayLabel(g.ultimo) : `${dayLabel(g.primero)} to ${dayLabel(g.ultimo)}`;
  const versiones = Object.keys(g.versiones).sort().join(', ');
  return el('div', { class: `err-row${g.viejo ? ' err-row--viejo' : ''}` },
    el('div', { class: 'err-ico', title: nombre, role: 'img', 'aria-label': nombre }, ico),
    el('div', { class: 'err-cuerpo' },
      el('p', { class: 'err-msg' }, mensajeEn(g.m)),
      g.f ? el('p', { class: 'err-lugar' }, el('code', {}, g.f)) : null,
      el('div', { class: 'err-meta' },
        el('span', { class: 'q' }, listaDe(g.paginas, paginaLabel)),
        el('span', { class: 'q' }, listaDe(g.navegadores, navegadorLabel)),
        versiones ? el('span', { class: 'q' }, `v${versiones}`) : null,
        el('span', { class: 'q' }, dias),
        g.viejo ? el('span', { class: 'q q--ok', title: 'The newest version in the range did not have it' }, `not seen after v${g.ultimaVersion}`) : null)),
    el('div', { class: 'err-n', title: 'Loads that saw it' }, n(g.n)));
}

/** Un porcentaje que no esconde lo poco: 2 de 674 es 0,3 %, no 0 %. */
const pctFino = (a, b) => (!b ? '—' : a && a / b < 0.01 ? `${((a / b) * 100).toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%` : porcentaje(a, b));

/**
 * 📋 WBR, the Weekly Business Review: the weekly email's tables, for any closed week (D-352, D-560).
 * The headline and the top 10 games over the week, the four before it, this month so far and the
 * two before, and first the week in progress (partial) on the latest week; lab plays out. On a phone the tables scroll sideways with the names pinned.
 */
let memoTrend = {};
const SIN_FLAGS = {};
/**
 * The WBR shared by link: 🔗 Share freezes this week's WBR as it reads now (its trend as JSON, with its
 * title and note) in `wbrShared/<id>`, which anyone with the link reads and nobody can list; the public
 * page `/wbr/?id=<id>` draws it with the same code (`wbr-view.js`). The owner lists this week's links
 * here and stops sharing one by deleting it.
 */
const idCompartido = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const urlCompartido = id => new URL(`../wbr/?id=${id}`, location.href).href;

async function leerCompartidos() {
  if (!S.user) { S.wbrCompartidos = {}; return; }
  try { S.wbrCompartidos = (await get(ref(db, 'wbrShared'))).val() || {}; } catch { S.wbrCompartidos = {}; }
  render();
}

async function compartirWbr(w, nota) {
  const t = memoTrend.out;
  if (!t) return;
  S.wbrCompartiendo = true; render();
  const id = idCompartido(), at = Date.now();
  const titulo = `📋 WBR · ${wbrDay(w.from).replace(/, \d{4}$/, '')} – ${wbrDay(w.to)}`;
  try {
    await set(ref(db, `wbrShared/${id}`), { json: JSON.stringify({ v: 1, titulo, nota, at, t, destacados: highlights(t) }), from: w.from, to: w.to, at });
    S.wbrCompartirMsg = `Shared ✓ ${horaLabel(at)}: the link below shows this WBR as it reads now.`;
    try { await navigator.clipboard.writeText(urlCompartido(id)); S.wbrCompartirMsg += ' Link copied.'; } catch { /* the link is still on screen */ }
  } catch (e) { S.wbrCompartirMsg = `Not shared: ${e.message}`; }
  S.wbrCompartiendo = false;
  await leerCompartidos();
}

async function dejarDeCompartir(id) {
  try { await set(ref(db, `wbrShared/${id}`), null); S.wbrCompartirMsg = 'That link no longer opens ✓'; } catch (e) { S.wbrCompartirMsg = `Not removed: ${e.message}`; }
  await leerCompartidos();
}

/** This week's shared links, newest first, each with Copy and Stop sharing. */
function wbrCompartidos(w) {
  if (S.wbrCompartidos === undefined) { S.wbrCompartidos = null; leerCompartidos(); }
  const mios = Object.entries(S.wbrCompartidos || {}).filter(([, x]) => x?.to === w.to).sort((a, b) => b[1].at - a[1].at);
  if (!mios.length && !S.wbrCompartirMsg) return null;
  return el('div', { class: 'wbr-compartidos' },
    S.wbrCompartirMsg ? el('p', { class: 'muted small', role: 'status' }, S.wbrCompartirMsg) : null,
    ...mios.map(([id, x]) => el('div', { class: 'wbr-compartido' },
      el('a', { href: urlCompartido(id), target: '_blank', rel: 'noopener' }, `Shared ${fechaLabel(x.at)}, ${horaLabel(x.at)}`),
      el('button', { type: 'button', class: 'btn btn--sm btn--ghost', onClick: async () => { try { await navigator.clipboard.writeText(urlCompartido(id)); S.wbrCompartirMsg = 'Link copied ✓'; } catch { S.wbrCompartirMsg = urlCompartido(id); } render(); } }, 'Copy link'),
      el('button', { type: 'button', class: 'btn btn--sm btn--ghost', onClick: () => dejarDeCompartir(id) }, 'Stop sharing'))));
}

function vistaWbr(now) {
  const w = weekOf(S.ruta.args[0], now);
  const nota = 'The closed week (Sunday to Saturday, Pacific time) against the four before and the last three months, like the Sunday email; on the latest closed week, the week so far goes first and the month runs to today (marked *, partial, not compared). Lab plays left out (D-560). Browsers and visits before Nov 16 follow UTC days (D-561).';
  const cabeza = [...titulo(`📋 WBR · ${wbrDay(w.from).replace(/, \d{4}$/, '')} – ${wbrDay(w.to)}`, nota),
    el('div', { class: 'wbr-nav' },
      el('a', { class: 'btn btn--sm btn--ghost', href: ir('wbr', [isoDay(w.to - 7)]) }, '‹ Week before'),
      w.to < weekOf(null, now).to ? el('a', { class: 'btn btn--sm btn--ghost', href: ir('wbr', [isoDay(w.to + 7)]) }, 'Week after ›') : null,
      S.daysLoaded && S.torneosLoaded ? el('button', { type: 'button', class: 'btn btn--sm btn--ghost', disabled: S.wbrCompartiendo || null, onClick: () => compartirWbr(w, nota) }, '🔗 Share') : null),
    wbrCompartidos(w)];
  if (!S.daysLoaded || !S.torneosLoaded) return [...cabeza, el('p', { class: 'empty' }, 'Loading…')];
  // Kept until its data or week changes: every Firebase answer and the 30 s tick redraw the panel (it froze)
  const dias = wbrDays(), copas = playerCups(), flags = S.flags || SIN_FLAGS;
  // The latest closed week also shows the week in progress, first and partial
  const actual = w.to === weekOf(null, now).to ? currentWeek(now) : null;
  if (memoTrend.days !== dias || memoTrend.copas !== copas || memoTrend.flags !== flags || memoTrend.to !== w.to || memoTrend.hoy !== actual?.to) memoTrend = { days: dias, copas, flags, to: w.to, hoy: actual?.to, out: trend({ days: dias, torneos: copas, flags }, w, { actual }) };
  return [...cabeza, ...wbrBody(memoTrend.out, highlights(memoTrend.out))];
}

/**
 * 🎮 Games, the report by game: every public game ranked by its games finished in the closed week
 * (with the week in progress apart, the change, its share, its browsers and eight weeks of trend), and
 * below one toggle per game that unfolds its key usage metrics week by week. Counted as the WBR counts
 * (D-560, D-561, D-590); the pure part is `game-report.js`.
 */
let memoReporte = {};
function vistaReporte(now) {
  const w = weekOf(S.ruta.args[0], now);
  const nota = 'Public games by games finished in the closed week (Sunday to Saturday, Pacific time), counted as in the WBR: lab plays out (D-560), modes and versions together.';
  const cabeza = [...titulo(`🎮 Games · ${wbrDay(w.from).replace(/, \d{4}$/, '')} – ${wbrDay(w.to)}`, nota),
    el('div', { class: 'wbr-nav' },
      el('a', { class: 'btn btn--sm btn--ghost', href: ir('reporte', [isoDay(w.to - 7)]) }, '‹ Week before'),
      w.to < weekOf(null, now).to ? el('a', { class: 'btn btn--sm btn--ghost', href: ir('reporte', [isoDay(w.to + 7)]) }, 'Week after ›') : null)];
  if (!S.daysLoaded || !S.torneosLoaded) return [...cabeza, el('p', { class: 'empty' }, 'Loading…')];
  // Kept until its data or week changes: every Firebase answer and the 30 s tick redraw the panel
  const dias = wbrDays(), copas = playerCups(), flags = S.flags || SIN_FLAGS;
  const actual = w.to === weekOf(null, now).to ? currentWeek(now) : null;
  if (memoReporte.days !== dias || memoReporte.copas !== copas || memoReporte.flags !== flags || memoReporte.to !== w.to || memoReporte.hoy !== actual?.to) memoReporte = { days: dias, copas, flags, to: w.to, hoy: actual?.to, out: gameReport({ days: dias, torneos: copas, flags }, w, { actual }) };
  const r = memoReporte.out, k = r.cerrada;
  if (!r.ranking.length) return [...cabeza, el('p', { class: 'empty' }, 'No games played in these weeks.')];
  const fmt = (v, kind) => (v === null || v === undefined ? 'n/a' : kind === 'pct' ? `${v.toLocaleString(LOCALE, { maximumFractionDigits: 1 })}%` : kind === 'dec' ? v.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : n(v));
  const cambioTxt = c => (c === null || c === undefined ? '' : ` (${c > 0 ? '+' : c < 0 ? '−' : '±'}${Math.abs(c)}%)`);
  const cerradaTxt = r.columnas[k];

  // The ranking: one row per game
  const ranking = el('div', { class: 'wbr-scroll' }, el('table', { class: 'wbr' },
    el('thead', {}, el('tr', {}, el('th', {}, 'Game'), el('th', {}, `Finished ${cerradaTxt}`), ...(k ? [el('th', {}, r.columnas[0])] : []),
      el('th', {}, 'Share'), el('th', {}, 'Browsers'), el('th', {}, 'Finished of started'), el('th', { title: `The last ${REPORT_WEEKS} closed weeks, oldest first` }, `${REPORT_WEEKS} weeks`))),
    el('tbody', {}, ...r.ranking.map(g => el('tr', {},
      el('th', {}, `${g.puesto}. ${g.nombre}`),
      el('td', { class: 'wbr-ahora' }, el('b', {}, n(g.terminadas)), cambioTxt(g.cambio)),
      ...(k ? [el('td', {}, n(g.parcial || 0))] : []),
      el('td', {}, fmt(g.share, 'pct')), el('td', {}, fmt(g.jugadores)), el('td', {}, fmt(g.completan, 'pct')),
      el('td', { class: 'reporte-spark', 'aria-label': `Trend over ${REPORT_WEEKS} weeks` }, g.tendencia))))));

  // The toggles: one per game, in the ranking's order; the top game opens by default
  S.reporteAbiertos ||= new Set([r.ranking[0].id]);
  const alternar = id => { if (S.reporteAbiertos.has(id)) S.reporteAbiertos.delete(id); else S.reporteAbiertos.add(id); render(); };
  const toggles = el('div', { class: 'chips', role: 'group', 'aria-label': 'Games to unfold' },
    ...r.ranking.map(g => el('button', { type: 'button', 'aria-pressed': String(S.reporteAbiertos.has(g.id)), onClick: () => alternar(g.id) }, g.nombre)));
  const nombreMetrica = Object.fromEntries(GAME_METRICS.map(([m, nombre, kind]) => [m, [nombre, kind]]));
  const tarjetas = r.ranking.filter(g => S.reporteAbiertos.has(g.id)).map(g => {
    const j = r.juegos[g.id];
    return el('div', { class: 'reporte-juego' },
      el('h3', {}, `${g.puesto}. ${j.nombre}`),
      el('div', { class: 'wbr-scroll' }, el('table', { class: 'wbr' },
        el('thead', {}, el('tr', {}, el('th', {}, ''), ...r.columnas.map(c => el('th', {}, c)))),
        el('tbody', {}, ...j.metricas.map(m => { const [nombre, kind] = nombreMetrica[m]; return el('tr', {}, el('th', {}, nombre),
          ...j.filas[m].map((v, i) => el('td', { class: i === k ? 'wbr-ahora' : null }, i === k ? el('b', {}, fmt(v, kind)) : fmt(v, kind)))); })))));
  });
  return [...cabeza,
    el('h3', {}, 'Ranking'),
    el('p', { class: 'muted small' }, `Change against the week before. Share: of all games finished. Browsers: those that finished it at least once (n/a before D-590's count). Finished of started: games finished over games started.`),
    ranking,
    el('h3', {}, 'By game'),
    el('p', { class: 'muted small' }, 'Turn a game on to see its key metrics week by week. Its card leaves out a metric that is zero in every week (no rooms for a solo game).'),
    toggles,
    ...(tarjetas.length ? tarjetas : [el('p', { class: 'empty' }, 'Turn a game on above.')]),
    ...(k ? [el('p', { class: 'muted small' }, `* Partial: the week so far, to ${wbrDay(actual.to).replace(/, \d{4}$/, '')}.`)] : []),
  ];
}

function vistaSalud(now) {
  const rango = rangeOf(S.range);
  const s = salud(ptDays(), { from: rango.from, to: rango.to });
  const hoy = salud(ptDays(), { from: pacificDay(now), to: pacificDay(now) });
  const nota = 'What fails for whoever opens the site: pages that did not start, errors and how long until they can play. Each phone records it, once per load and type, with no IP or full address (D-251). A load is an opened page: those that started are the views in Traffic. UTC days.';
  if (s.desde === null) {
    return [...titulo(`🩺 Health · ${tituloRango()}`, nota),
      el('p', { class: 'empty' }, S.daysLoaded ? 'Nothing recorded in this range yet: recording started with D-251.' : 'Loading…')];
  }
  const t = s.total;
  const periodos = groupDays(s.porDia, rango.grano);
  const maxD = Math.max(0, ...periodos.map(d => d.alguna));
  const paginas = Object.entries(s.paginas).filter(([, p]) => p.alguna).sort((a, b) => (b[1].alguna / (b[1].cargas || 1)) - (a[1].alguna / (a[1].cargas || 1)) || b[1].cargas - a[1].cargas);
  const lentas = Object.entries(s.paginas).filter(([, p]) => p.medidas).sort((a, b) => b[1].lentas / b[1].medidas - a[1].lentas / a[1].medidas || b[1].medidas - a[1].medidas);
  const tiposTotal = ['arranque', 'recurso', 'js', 'promesa'].map(k => [k, t[k]]);
  const maxTipo = Math.max(0, ...tiposTotal.map(([, v]) => v));
  const navegadores = {};
  for (const g of s.errores) for (const [b, v] of Object.entries(g.navegadores)) navegadores[b] = (navegadores[b] || 0) + v;
  const navs = top(navegadores, 10);
  const maxN = Math.max(0, ...navs.map(([, v]) => v));
  const VISIBLES = 30;
  const errores = S.erroresTodos ? s.errores : s.errores.slice(0, VISIBLES);

  return [
    ...titulo(`🩺 Health · ${tituloRango()}`, nota),
    s.desde > rango.from ? el('p', { class: 'muted small' }, `Recorded since ${dayLabel(s.desde)}: there is no data before that.`) : null,
    el('div', { class: 'tiles' },
      tile(pctFino(t.arranque, t.cargas), `did not start · ${n(t.arranque)} of ${n(t.cargas)} loads`, { hot: t.arranque > 0, info: TIPO_FALLA.arranque[2] }),
      tile(pctFino(t.alguna, t.cargas), `loads with some failure · ${n(t.alguna)}`, { hot: t.alguna > 0 }),
      tile(pctFino(t.lentas, t.medidas), 'took 6 s or more to start', { info: `of ${n(t.medidas)} measured loads, those visible the whole time` }),
      tile(s.errores.length, 'distinct errors'),
      tile(hoy.total.alguna, 'loads with failures today', { hot: hoy.total.arranque > 0 }),
    ),
    el('div', { class: 'grid2' },
      bloque({ dia: 'Loads with failures per day', semana: 'Loads with failures per week', mes: 'Loads with failures per month' }[rango.grano],
        `In pink, those that did not start.${rango.grano === 'semana' ? ' The date is the Monday of each week.' : ''}`,
        lista(periodos.map(d => bar(d.label, [seg(C_TORNEO, d.arranque), seg('var(--yellow)', Math.max(0, d.alguna - d.arranque))], maxD, {
          cifra: d.alguna, detail: d.cargas ? `${porcentaje(d.alguna, d.cargas)} of ${n(d.cargas)} loads` : '',
        })), 'Nothing yet.', 'bars')),
      bloque('What failed', 'Loads that had each thing. A load can have more than one.',
        lista(tiposTotal.map(([k, v]) => bar(`${TIPO_FALLA[k][0]} ${TIPO_FALLA[k][1]}`, [seg(k === 'arranque' ? C_TORNEO : 'var(--yellow)', v)], maxTipo, { detail: TIPO_FALLA[k][2] })), 'Nothing yet.', 'bars')),
    ),
    bloque('Errors', `Each error once; the number is loads that hit it. Grey: fixed in v${s.versionActual}.`,
      lista(errores.map(filaError), 'No errors in this range.', 'errs'),
      s.errores.length > VISIBLES ? el('button', { class: 'btn btn--ghost btn--sm', style: 'margin-top:10px', onClick: () => { S.erroresTodos = !S.erroresTodos; render(); } },
        S.erroresTodos ? 'Show fewer' : `Show all ${n(s.errores.length)}`) : null),
    el('div', { class: 'grid2' },
      bloque('Pages with failures', 'Of each page\'s loads, how many had some failure.',
        lista(paginas.map(([k, p]) => bar(paginaLabel(k), [seg(C_TORNEO, p.arranque), seg('var(--yellow)', Math.max(0, p.alguna - p.arranque))], Math.max(1, p.cargas), {
          cifra: p.alguna, note: pctFino(p.alguna, p.cargas), detail: `of ${n(p.cargas)} loads${p.arranque ? ` · ${n(p.arranque)} did not start` : ''}`,
        })), 'No pages with failures in this range.', 'bars')),
      bloque('Browser of the errors', 'Browser and major version (iOS version on iPhone/iPad).',
        lista(navs.map(([k, v]) => bar(navegadorLabel(k), [seg('var(--yellow)', v)], maxN)), 'No errors in this range.', 'bars')),
    ),
    bloque('How long until they can play', `Time until the page is usable. Green to purple: ${TRAMOS.map(([, l]) => l).join(' · ')}.`,
      lista(lentas.map(([k, p]) => bar(paginaLabel(k), TRAMOS.map(([tr, l]) => ({ ...seg(C_TRAMO[tr], p.listo[tr] || 0), title: l })), p.medidas, {
        note: porcentaje(p.lentas, p.medidas), detail: `${n(p.lentas)} of ${n(p.medidas)} measured loads took 6 s or more`,
      })), 'Nothing yet.', 'bars')),
  ];
}

/* ------------------------------------------------------------------ */
/* The domains (D-348): Summary, Group, Individual, Uno al día, Users  */
/* ------------------------------------------------------------------ */

/** The range and the one before it, with what each domain counts in both. */
function periodos() {
  const r = rangeOf(S.range), a = rangoAnterior(r);
  return { r, a };
}
const terminadasSalas = e => Object.values(e).reduce((k, g) => k + g.terminadas, 0);
const pctDe = (a, b) => (b ? Math.round((a / b) * 100) : null);
const pctTxt = p => (p === null ? '—' : `${p}%`);

/**
 * The analyst's front page (D-348): the main metric (games finished), one card per domain with
 * its headline and its change against the period before, and what is being played now.
 */
function vistaResumen(now) {
  const { r, a } = periodos();
  const pd = partidasDominio(playerDays(), r), pda = partidasDominio(playerDays(), a);
  const f = finales(playerDays(), r), fa = finales(playerDays(), a);
  const rc = resumenCopas(playerCups(), r, now), rca = resumenCopas(playerCups(), a, now);
  const norte = f.terminadas + terminadasSalas(embudoSalas(playerDays(), r)) + rc.jugadas;
  const norteA = fa.terminadas + terminadasSalas(embudoSalas(playerDays(), a)) + rca.jugadas;
  const u = usuarios(ptDays(), r), ua = usuarios(ptDays(), a);
  const t = trafico(ptDays(), r), ta = trafico(ptDays(), a);
  const sg = senales(ptDays(), r), sga = senales(ptDays(), a);
  const h = salud(ptDays(), r), ha = salud(ptDays(), a);
  const uad = unoAlDiaDelRango({ days: ptDays(), ...S.uad }, { from: r.from, to: r.to, hoy: pacificDay(now) });
  const uada = unoAlDiaDelRango({ days: ptDays(), ...S.uad }, { from: a.from, to: a.to, hoy: a.to });
  const fallas = pctDe(h.total.alguna, h.total.cargas), fallasA = pctDe(ha.total.alguna, ha.total.cargas);
  const vivas = salasVivas(now).propias.filter(x => x.active).length;
  const sinRed = liveLocal(S.days, now).length;
  const jugandoCopa = copasEnCurso(S.torneos, now).reduce((k, c) => k + c.jugando.length, 0);
  const tarjeta = (sec, cifra, label, cambio, extra = '', menosEsMejor = false) => {
    const [ico, nombre] = SECCION[sec];
    return tile(cifra, `${ico} ${nombre} · ${label}`, { href: ir(sec), cambio, info: extra, menosEsMejor });
  };
  const porDia = pd.grupo.byDay.map((d, i) => ({ day: d.day, grupo: d.total, individual: pd.individual.byDay[i].total, torneo: rc.porDia[i]?.total || 0 }));
  let atencion = null;
  if (S.panelUx) {
    if (S.user) { escucharFeedback(); escucharFlagsListas(); }
    const fbAll = S.fbTodo ? feedbackRows(S.fbTodo, S.fbEstado, 'all', 'all') : [];
    const splashRows = S.splash !== undefined ? switches({ remote: S.splash, active: SPLASH_ACTIVE, campaigns: CAMPAIGNS }).filter(x => !x.archived) : [];
    const cruces = splashRows.length ? overlaps(splashRows, todayOf(now)) : [];
    const p = S.push || {};
    const atrasada = S.push !== null && p.vuelta ? vueltaAtrasada(p.vuelta, now) : false;
    const lat = latidoDelRango(p.dias, r);
    const items = attentionItems({
      feedbackRows: fbAll, flags: S.flags || {}, flagsReady: S.flagsReady || {}, flagState,
      splashOverlaps: cruces, pushBehind: atrasada, heartbeatMaxGap: lat.dias ? lat.maxHueco : 0,
    });
    if (items.length) {
      atencion = el('section', { class: 'panel atencion', 'aria-label': 'Needs attention' },
        el('div', { class: 'atencion-cabeza' }, el('strong', {}, '⚡ Needs attention'), el('span', { class: 'muted small' }, `${items.length} item${items.length === 1 ? '' : 's'}`)),
        el('div', { class: 'atencion-lista' }, ...items.map(it => (it.href
          ? el('a', { class: `atencion-item atencion--${it.tone}`, href: it.href }, el('span', { 'aria-hidden': 'true' }, it.icon), el('span', {}, it.label))
          : el('button', {
            type: 'button', class: `atencion-item atencion--${it.tone}`,
            onClick: () => {
              if (it.action.sec === 'feedback') {
                S.fbStage = it.action.fbStage ?? null;
                S.fbNeedsReply = Boolean(it.action.fbNeedsReply);
                S.fbFiltro = 'open';
              }
              if (it.action.campTab) S.campTab = it.action.campTab;
              location.hash = ir(it.action.sec);
            },
          }, el('span', { 'aria-hidden': 'true' }, it.icon), el('span', {}, it.label))))));
    }
  }
  return [
    ...titulo(`📊 Summary · ${tituloRango()}`, 'Each card vs. the previous period of the same length. Pacific days.'),
    atencion,
    franja('pulso'),
    el('div', { class: 'tiles' },
      tile(norte, '⭐ games finished', { cambio: vs(norte, norteA), info: 'main metric: rooms with an ending, offline games finished and The Cup games' }),
      tile(u.semana || '—', 'browsers active in 7 days', { href: ir('usuarios'), cambio: u.semana ? variacion(u.semana, usuarios(ptDays(), { from: a.to - 6, to: a.to }).semana) : undefined, info: 'since D-349' }),
      tile(vivas + sinRed + jugandoCopa, '🟢 playing now', { href: ir('ahora'), info: `${n(vivas)} rooms · ${n(sinRed)} offline · ${n(jugandoCopa)} in cups` }),
    ),
    el('div', { class: 'tiles' },
      tarjeta('grupo', pd.grupo.total, 'games', vs(pd.grupo.total, pda.grupo.total)),
      tarjeta('individuales', pd.individual.total, 'games', vs(pd.individual.total, pda.individual.total), 'One a Day included'),
      tarjeta('torneo', rc.jugadas, 'games played', vs(rc.jugadas, rca.jugadas), `participation ${pctTxt(pct(rc.participacion))}`),
      tarjeta('unoaldia', uad.partidas, 'games', vs(uad.partidas, uada.partidas), `back the next day ${pctTxt(uad.d1)}`),
      tarjeta('usuarios', u.diario || '—', 'active per day', u.diario ? vs(u.diario, ua.diario) : undefined, u.pegajosidad === null ? '' : `stickiness ${u.pegajosidad}%`),
      tarjeta('trafico', t.visitas, 'visits', vs(t.visitas, ta.visitas), `${pctTxt(pctDe(t.juegan, t.visitas))} go on to play · ${n(sg.compartidos)} shares`),
      tarjeta('salud', pctTxt(fallas), 'loads with failures', fallas === null || fallasA === null ? undefined : fallas - fallasA, h.total.arranque ? `⛔ ${n(h.total.arranque)} did not start` : 'all started', true),
    ),
    franja('tend'),
    serie('Games per period', 'Cyan, group; yellow, individual; pink, The Cup games.', porDia, r,
      [['grupo', C_TOTAL], ['individual', C_SIN_RED], ['torneo', C_TORNEO]], 'resumen'),
  ];
}

/** Group games (D-348): rooms, one phone and against the phone. */
function vistaGrupo(now) {
  const { r, a } = periodos();
  const pd = partidasDominio(playerDays(), r).grupo, pda = partidasDominio(playerDays(), a).grupo;
  const e = embudoSalas(playerDays(), r), ea = embudoSalas(playerDays(), a);
  const f = finales(playerDays(), r);
  const s = summarize(playerDays(), { from: r.from, to: r.to, incluye: esJuego, modo: m => !isIndividualMode(m) });
  MODOS = s.modes;
  const sum = k => Object.values(e).reduce((x, g) => x + g[k], 0);
  const conRival = sum('conRival'), creadas = sum('creadas'), term = sum('terminadas');
  const conRivalA = Object.values(ea).reduce((x, g) => x + g.conRival, 0);
  const juegos = Object.entries(pd.byGame).sort((x, y) => y[1] - x[1]);
  const maxJ = Math.max(0, ...juegos.map(([, v]) => v));
  const salas = Object.entries(e).sort((x, y) => y[1].creadas - x[1].creadas);
  const maxS = Math.max(0, ...salas.map(([, g]) => g.creadas));
  const terminan = Object.entries(f.porJuego).filter(([, g]) => g.grupo).sort((x, y) => y[1].finGrupo - x[1].finGrupo);
  const maxT = Math.max(0, ...terminan.map(([, g]) => g.finGrupo));
  const modos = Object.entries(pd.byMode).sort((x, y) => y[1] - x[1]);
  const maxM = Math.max(0, ...modos.map(([, v]) => v));
  const players = Object.entries(s.byPlayers).filter(([k]) => k !== '1').sort((x, y) => Number(x[0]) - Number(y[0]));
  const maxP = Math.max(0, ...players.map(([, v]) => v));
  return [
    ...titulo(`👥 Group · ${tituloRango()}`, 'Rooms, one phone and vs. the phone. A room counts once someone joins. Pacific days.'),
    franja('pulso'),
    el('div', { class: 'tiles' },
      tile(pd.total, 'group games', { cambio: vs(pd.total, pda.total) }),
      tile(conRival, 'rooms with an opponent', { cambio: vs(conRival, conRivalA) }),
      tile(pctTxt(pctDe(conRival, creadas)), 'rooms an opponent joined', { info: `${n(creadas - conRival)} were left alone` }),
      tile(pctTxt(pctDe(term, conRival)), 'rooms that reached the end', { info: 'with a winner or a tie' }),
      tile(f.otras, 'rematches and "again"', { info: 'all offline games: not split by domain' }),
    ),
    franja('diag'),
    conCsv(bloque('Games by game', `Tap a game to see its card. Its modes: ${MODE_IDS.filter(m => !MODES[m].torneo && !MODES[m].individual).map(m => `${modeIcon(m)} ${MODES[m].label}`).join(' · ')}.`,
      lista(juegos.map(([id, v]) => bar(gameLabel(id), [seg(C_TOTAL, v)], maxJ, { href: ir('juego', [id]) })), 'Nothing yet.', 'bars')), 'grupo-juegos', juegos.map(([id, v]) => ({ juego: id, partidas: v }))),
    el('div', { class: 'grid2' },
      conCsv(bloque('Rooms, step by step', 'Created → joined (cyan) → finished (green). Length: median.',
        lista(salas.map(([id, g]) => bar(gameLabel(id), [seg('var(--lime)', g.terminadas), seg(C_TOTAL, g.conRival - g.terminadas), seg('rgba(255,255,255,0.25)', g.creadas - g.conRival)], maxS, {
          cifra: g.creadas, detail: `${pctTxt(pctDe(g.conRival, g.creadas))} with opponent · ${pctTxt(pctDe(g.terminadas, g.conRival))} to the end${g.medianaMs ? ` · lasts ${minutos(g.medianaMs)}` : ''}`,
        })), 'No rooms in this range.', 'bars')), 'grupo-salas', salas.map(([id, g]) => ({ juego: id, ...g }))),
      conCsv(bloque('Finished on one phone', 'Finished out of started.',
        lista(terminan.map(([id, g]) => bar(gameLabel(id), [seg(C_SIN_RED, g.finGrupo)], maxT, { cifra: g.finGrupo, detail: `${pctTxt(pctDe(g.finGrupo, g.grupo))} of ${n(g.grupo)} started` })), 'Nothing yet.', 'bars')),
        'grupo-terminadas', terminan.map(([id, g]) => ({ juego: id, ...g }))),
    ),
    el('div', { class: 'grid2' },
      bloque('By mode', null, lista(modos.map(([m, v]) => bar(`${modeIcon(m)} ${MODES[m]?.label || m}`, [segModo(m, v)], maxM)), 'Nothing yet.', 'bars')),
      bloque('Players per game', null, lista(players.map(([k, v]) => bar(`${k} players`, [seg(C_SIN_RED, v)], maxP)), 'Nothing yet.', 'bars')),
    ),
    franja('tend'),
    serie('Group games per period', null, pd.byDay, r, [['total', C_TOTAL]], 'grupo-serie'),
    sinRedRecientes(r, 'grupo'),
    bitacora(r),
  ];
}

/** Individual games (D-348): solo and Uno al día, with their real difficulty. */
function vistaIndividuales(now) {
  const { r, a } = periodos();
  const pd = partidasDominio(playerDays(), r).individual, pda = partidasDominio(playerDays(), a).individual;
  const f = finales(playerDays(), r);
  const dif = dificultad(playerDays(), r, now);
  const term = Object.values(f.porJuego).reduce((k, g) => k + g.finIndividual, 0);
  const ab = dif.reduce((k, g) => k + g.abandonos, 0), emp = dif.reduce((k, g) => k + g.empezadas, 0);
  const juegos = Object.entries(pd.byGame).sort((x, y) => y[1] - x[1]);
  const maxJ = Math.max(0, ...juegos.map(([, v]) => v));
  const maxD = Math.max(0, ...dif.map(g => g.empezadas));
  const q = xs => (xs[1] === null ? '—' : `${xs[0]}–${xs[1]}–${xs[2]}`);
  const qT = xs => (xs[1] === null ? '—' : xs.map(x => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`).join('–'));
  return [
    ...titulo(`🧍 Individual · ${tituloRango()}`, 'Games for one person: The Cup\'s standalone games, the solo ones and One a Day. Pacific days.'),
    franja('pulso'),
    el('div', { class: 'tiles' },
      tile(pd.total, 'individual games', { cambio: vs(pd.total, pda.total) }),
      tile(pctTxt(pctDe(term, pd.total)), 'finished', { info: 'since D-348' }),
      tile(pctTxt(pctDe(ab, emp)), 'abandoned halfway', { info: 'no ending and an hour without signal', hot: emp > 0 && ab / emp > 0.3 }),
      tile(f.otras, '"again"', { info: 'all offline games: not split by domain' }),
    ),
    franja('diag'),
    conCsv(bloque('Real difficulty', 'Score and time, in quartiles. High middle = easy.',
      lista(dif.map(g => bar(g.variante ? `${gameLabel(g.game)} · ${g.variante}` : gameLabel(g.game), [seg(C_SIN_RED, g.terminadas), seg('rgba(255,255,255,0.25)', g.empezadas - g.terminadas)], maxD, {
        cifra: g.empezadas, detail: `score ${q(g.puntaje)} · time ${qT(g.tiempo)} · ${pctTxt(pctDe(g.abandonos, g.empezadas))} abandoned`,
      })), 'Nothing yet.', 'bars')),
      'individuales-dificultad', dif.map(g => ({ juego: g.k, empezadas: g.empezadas, terminadas: g.terminadas, abandonos: g.abandonos, puntaje_p25: g.puntaje[0], puntaje_p50: g.puntaje[1], puntaje_p75: g.puntaje[2], seg_p25: g.tiempo[0], seg_p50: g.tiempo[1], seg_p75: g.tiempo[2] }))),
    conCsv(bloque('Games by game', null, lista(juegos.map(([id, v]) => bar(gameLabel(id), [seg(C_SIN_RED, v)], maxJ, { href: ir('juego', [id]) })), 'Nothing yet.', 'bars')),
      'individuales-juegos', juegos.map(([id, v]) => ({ juego: id, partidas: v }))),
    franja('tend'),
    serie('Individual games per period', null, pd.byDay, r, [['total', C_SIN_RED]], 'individuales-serie'),
    sinRedRecientes(r, 'individual'),
  ];
}

/** Uno al día as its own domain (D-348): the block it had in Games, with the bands. */
function vistaUnoAlDia(now) {
  const { r, a } = periodos();
  const u = unoAlDiaDelRango({ days: ptDays(), ...S.uad }, { from: r.from, to: r.to, hoy: pacificDay(now) });
  const ua = unoAlDiaDelRango({ days: ptDays(), ...S.uad }, { from: a.from, to: a.to, hoy: a.to });
  return [
    ...titulo(`📅 One a Day · ${tituloRango()}`, 'The game of the day, the same for everyone (D-230). Pacific days.'),
    franja('pulso'),
    el('div', { class: 'tiles' },
      tile(u.partidas, 'games', { cambio: vs(u.partidas, ua.partidas) }),
      tile(u.jugadores, 'players with a name', { cambio: vs(u.jugadores, ua.jugadores) }),
      tile(pctTxt(u.d1), 'back the next day'),
      tile(pctTxt(u.d7), 'back after 7 days'),
    ),
    franja('diag'),
    bloqueUnoAlDia(r),
    franja('tend'),
    serie('One a Day games per period', null, u.porDia, r, [['total', C_SIN_RED]], 'uno-al-dia-serie'),
  ];
}

const VUELTA_LABEL = { nueva: 'First time', d1: 'The next day', 'd2-7': 'Between 2 and 7 days', 'd8-30': 'Between 8 and 30 days', d31: 'More than 30 days' };
const FREC_LABEL = { f1: '1 day of 28', 'f2-3': '2 to 3 days', 'f4-7': '4 to 7 days', 'f8-14': '8 to 14 days', f15: '15 days or more' };

/**
 * Users (D-348, D-349): active browsers, new and returning, cohorts, frequency, and where they
 * are from and in which language they play (what Audience showed).
 */
function vistaUsuarios(now) {
  const { r, a } = periodos();
  const u = usuarios(ptDays(), r), ua = usuarios(ptDays(), a);
  const sg = senales(ptDays(), r);
  const co = cohortes(ptDays(), { hoy: Math.min(r.to, pacificDay(now)) });
  const vuelta = ordenTramos(sg.vuelta), frec = ordenTramos(sg.frec);
  const maxV = Math.max(0, ...vuelta.map(([, v]) => v)), maxF = Math.max(0, ...frec.map(([, v]) => v));
  const audiencia = vistaAudiencia(now).slice(3);
  const desde = u.desde === null ? 'No browsers counted yet: they are counted since D-349.' : u.desde > r.from ? `Counted since ${dayLabel(u.desde)} (D-349).` : '';
  return [
    ...titulo(`🌎 Users · ${tituloRango()}`, 'A user = a browser, anonymous. Clearing data counts as new. Pacific days.'),
    desde ? el('p', { class: 'muted small' }, desde) : null,
    franja('pulso'),
    el('div', { class: 'tiles' },
      tile(u.diario, 'active per day', { cambio: u.diario ? vs(u.diario, ua.diario) : undefined }),
      tile(u.semana, 'active in 7 days'),
      tile(u.mes, 'active in 30 days'),
      tile(u.pegajosidad === null ? '—' : `${u.pegajosidad}%`, 'stickiness', { info: 'active per day over active in 30 days' }),
      tile(pctTxt(pctDe(u.porDia.reduce((k, d) => k + d.jugaron, 0), u.porDia.reduce((k, d) => k + d.activos, 0))), 'of the active ones played'),
    ),
    franja('diag'),
    el('div', { class: 'grid2' },
      conCsv(bloque('When they last came', 'Days between visits.',
        lista(vuelta.map(([k, v]) => bar(VUELTA_LABEL[k] || k, [seg(C_IDIOMA, v)], maxV)), 'Nothing yet.', 'bars')), 'usuarios-vuelta', vuelta.map(([k, v]) => ({ tramo: k, visitas: v }))),
      conCsv(bloque('Frequency', 'Days active out of the last 28.',
        lista(frec.map(([k, v]) => bar(FREC_LABEL[k] || k, [seg(C_TORNEO, v)], maxF)), 'Nothing yet.', 'bars')), 'usuarios-frecuencia', frec.map(([k, v]) => ({ tramo: k, navegadores_dia: v }))),
    ),
    serie('Active per day', 'Cyan, active ones who had come before; green, new (seen for the first time in what was downloaded).',
      u.porDia.map(d => ({ day: d.day, vuelven: d.activos - d.nuevos, nuevos: d.nuevos })), r, [['vuelven', C_TOTAL], ['nuevos', C_IDIOMA]], 'usuarios-activos'),
    franja('tend'),
    conCsv(bloque('Cohorts by week', 'Share back after 1, 7 and 30 days. "—": not known yet.',
      co.length ? el('table', { class: 'cohortes' },
        el('thead', {}, el('tr', {}, ...['Week', 'Arrived', 'Day 1', 'Day 7', 'Day 30'].map(x => el('th', {}, x)))),
        el('tbody', {}, ...co.map(c => el('tr', {}, el('td', {}, periodLabel(c.semana, 'semana')), el('td', {}, n(c.tamano)), ...[c.d1, c.d7, c.d30].map(p => el('td', { style: p === null ? null : `background:rgba(46,230,214,${Math.min(0.6, p / 100)})` }, pctTxt(p))))))) : el('p', { class: 'empty' }, 'Nothing yet.')),
      'usuarios-cohortes', co.map(c => ({ semana: periodLabel(c.semana, 'semana'), ...c }))),
    ...audiencia,
  ];
}

/* ------------------------------------------------------------------ */
/* Timeline: the key events (D-408)                                    */
/* ------------------------------------------------------------------ */
/** Each kind of key event: icon, name and color. The kinds and their order come from `timeline.js`. */
const KIND = {
  'cup-game': ['🏆', 'La Copa games', C_TORNEO],
  room: ['📡', 'Room games', C_TOTAL],
  offline: ['🎮', 'Offline games', C_SIN_RED],
  daily: ['📅', 'One a Day', C_IDIOMA],
  'cup-new': ['✨', 'Cups created', 'var(--purple)'],
  'cup-join': ['✍️', 'Cup sign-ups', 'var(--purple)'],
  'cup-end': ['🏁', 'Cups finished', C_TORNEO],
  feedback: ['💬', 'Feedback', 'var(--yellow)'],
  campaign: ['📣', 'Campaigns seen', 'var(--pink)'],
};
/** A campaign seen, by its name in the panel: the splash's label or title, or the donation card. */
const campanaTxt = id => (id === 'support' ? '☕ the donation card'
  : `${CAMPAIGNS[id]?.emoji || ''} ${S.splash?.[id]?.label || CAMPAIGNS[id]?.title?.[PANEL_LANG] || CAMPAIGNS[id]?.title?.es || id}`.trim());
const TL_GRAINS = [['day', 'By day'], ['week', 'By week'], ['month', 'By month']];
const GRANO_TL = { dia: 'day', semana: 'week', mes: 'month' };
const TL_VISIBLES = 100;
const FEEDBACK_TIPO = { sugerencia: 'a suggestion', problema: 'a problem report', idea: 'an idea', otro: 'a message', criptico: 'a cryptic clue for Críptico' };

/** "Javi", "Javi and Cata", "Ana, Leo and Bia", each with their flag; no name is "Someone". */
const quienes = who => {
  const xs = who.map(w => (w.name ? quien(w.name, w.co, w.bot) : quien('Someone', w.co, w.bot)));
  return xs.flatMap((x, i) => [i === 0 ? '' : i === xs.length - 1 ? ' and ' : ', ', x]);
};
const copaTxt = c => [`La Copa (${c.name})`, c.lab ? el('span', { class: 'tag' }, 'lab') : null];

/** How an offline game was opened (stats.js `markOrigin`); nothing when it is not known. */
const ORIGEN = { card: '👆 from its card', random: '🎲 from Random game', daily: '📅 from One a Day' };
/** One key event as a sentence: who did what, and a second line with how it went. */
function frase(e) {
  const modo = e.mode && MODES[e.mode] ? ` ${MODES[e.mode].label}` : '';
  const empezo = e.startedAt ? `started ${horaLabel(e.startedAt)}` : '';
  const gano = e.tie ? '🤝 tie' : e.winner ? `🏆 ${e.winner} won` : '';
  switch (e.kind) {
    case 'cup-game': return [[...quienes(e.who), ' played ', ...copaTxt(e.cup), `, day ${e.cup.day}: `, miniLabel(e.game)],
      [`${e.s} of 100 in ${duracion(e.ms)}`, empezo].filter(Boolean).join(' · ')];
    case 'room': return [[...quienes(e.who), ' played ', gameLabel(e.game), ' on two phones'], [gano, empezo].filter(Boolean).join(' · ')];
    case 'offline': return [[...quienes(e.who), ' finished ', gameLabel(e.game), modo ? `,${modo}` : ''], [gano, e.detail, ORIGEN[e.origin], empezo].filter(Boolean).join(' · ')];
    case 'daily': return [[...quienes(e.who), ' finished their One a Day: ', gameLabel(e.game)], [e.detail, empezo].filter(Boolean).join(' · ')];
    case 'cup-new': return [[...quienes(e.who), ' created ', ...copaTxt(e.cup)], `${e.cup.days} days`];
    case 'cup-join': return [[...quienes(e.who), ' joined ', ...copaTxt(e.cup)], ''];
    case 'cup-end': return [[...copaTxt(e.cup), ' finished: ', e.tie ? 'tied at the top, ' : '🏆 ', quien(e.who[0].name, e.who[0].co), e.tie ? ' among them' : ' won'], e.detail];
    case 'feedback': return [[...quienes(e.who), ` sent ${FEEDBACK_TIPO[e.tipo] || 'feedback'}`, e.tester ? el('span', { class: 'tag' }, 'lab') : null],
      `“${e.text.length > 160 ? `${e.text.slice(0, 157)}…` : e.text}”`];
    case 'campaign': return [[...quienes(e.who), e.campaign === 'support' ? ' opened ' : ' saw the campaign ', campanaTxt(e.campaign)], e.times > 1 ? (e.anon ? `${e.times} views without a name within 2 minutes (could be different people)` : `${e.times} times in a row`) : ''];
    default: return [[e.kind], ''];
  }
}

function filaClave(e) {
  const [ico] = KIND[e.kind] || ['·'];
  const [texto, detalle] = frase(e);
  const cuerpo = [el('span', { class: 'hora' }, horaLabel(e.at)), el('span', { class: 'ico', 'aria-hidden': 'true' }, ico),
    el('span', { class: 'que' }, ...texto, detalle ? el('small', {}, detalle) : null)];
  return e.to ? enlace(e.to[0], e.to[1], { class: 'evento evento--link' }, ...cuerpo) : el('div', { class: 'evento' }, ...cuerpo);
}

/**
 * The moments of truth, one by one (D-408): every game that reached its end, every cup created,
 * joined or finished, and every feedback message, with who and when. Filtered by kind, counted by
 * day, week or month and by hour; tapping a period shows only its events.
 */
function vistaTimeline(now) {
  const { r, a } = periodos();
  const todos = keyEvents({ days: S.days, torneos: S.torneos, feedback: S.feedback }, r, now);
  const antes = keyEvents({ days: S.days, torneos: S.torneos, feedback: S.feedback }, a, now);
  const kinds = S.tlKinds || new Set(KINDS);
  const grano = S.tlGrain || GRANO_TL[r.grano] || 'day';
  const evs = todos.filter(e => kinds.has(e.kind));
  const cuenta = countKinds(todos), cuentaA = countKinds(antes);
  const per = periodosClave(evs, r, grano, now);
  const maxP = Math.max(0, ...per.map(p => p.total));
  const horas = byHour(evs);
  const maxH = Math.max(0, ...horas.map(h => h.total));
  const elegido = per.find(p => p.key === S.tlPeriod) || null;
  const enLista = elegido ? evs.filter(e => periodOf(e.day, grano) === elegido.key) : evs;
  const visibles = S.tlAll ? enLista : enLista.slice(0, TL_VISIBLES);
  const alternar = k => {
    const s = new Set(kinds);
    if (s.has(k) && s.size === 1) KINDS.forEach(x => s.add(x)); // the last one off turns them all back on
    else if (s.size === KINDS.length) { s.clear(); s.add(k); }  // from all, a tap shows only that kind
    else if (s.has(k)) s.delete(k); else s.add(k);
    S.tlKinds = s.size === KINDS.length ? null : s; S.tlAll = false; render();
  };
  const segs = byKind => KINDS.filter(k => kinds.has(k)).map(k => ({ ...seg(KIND[k][2], byKind[k] || 0), title: KIND[k][0] }));
  const pr = pacificRange(r, now);
  const grupos = [];
  for (const e of visibles) { if (grupos.at(-1)?.day !== e.day) grupos.push({ day: e.day, evs: [] }); grupos.at(-1).evs.push(e); }
  const total = todos.filter(e => kinds.has(e.kind)).length;
  const totalA = antes.filter(e => kinds.has(e.kind)).length;
  const csv = () => enLista.map(e => ({ date: e.day, time: horaLabel(e.at), kind: e.kind, who: e.who.map(w => w.name || 'Someone').join(' + '),
    game: e.game || '', cup: e.cup?.name || '', campaign: e.campaign || '', detail: frase(e)[1] || '' }));

  return [
    ...titulo(`🕑 Timeline · ${tituloRango()}`, `Finished games, cups, feedback and campaigns seen. ${ZONA_NOMBRE}.`),
    el('div', { class: 'tiles' },
      tile(total, `⭐ key events${kinds.size < KINDS.length ? ' (filtered)' : ''}`, { cambio: vs(total, totalA), info: `${n(evs.filter(e => ['cup-game', 'room', 'offline', 'daily'].includes(e.kind)).length)} games finished` }),
      ...KINDS.map(k => tile(cuenta[k], `${KIND[k][0]} ${KIND[k][1]}`, { onClick: () => alternar(k), pressed: kinds.has(k), cambio: vs(cuenta[k], cuentaA[k]) }))),
    el('p', { class: 'muted small' }, 'Tap a kind to see only it; tap more to add them; tap the last one again to see them all.'),
    conCsv(bloque(elegido ? `Key events · ${elegido.label}` : 'Key events', `Tap one to open it. From ${periodLabelDia(pr.from)} to ${periodLabelDia(pr.to)}.`,
      grupos.length ? el('div', { class: 'historia' }, ...grupos.flatMap(g => [el('p', { class: 'dia-grupo' }, fechaLabel(Date.parse(`${g.day}T12:00:00Z`))), ...g.evs.map(filaClave)]))
        : el('p', { class: 'empty' }, 'No key events in this range.'),
      enLista.length > TL_VISIBLES ? el('button', { type: 'button', class: 'btn btn--ghost btn--sm mas', onClick: () => { S.tlAll = !S.tlAll; render(); } }, S.tlAll ? 'Show fewer' : `Show all ${n(enLista.length)}`) : null),
    'timeline', csv),
    el('div', { class: 'grid2' },
      bloque('When', elegido ? `Showing ${elegido.label} above. Tap it again to see the whole range.` : 'Tap a period to see only its events above.',
        filtros(TL_GRAINS, grano, v => { S.tlGrain = v; S.tlPeriod = null; render(); }, 'Group by'),
        lista(per.map(p => {
          const b = bar(p.label, segs(p.byKind), maxP);
          return el('button', { type: 'button', class: `bar-btn${p.key === S.tlPeriod ? ' bar-btn--on' : ''}`, 'aria-pressed': String(p.key === S.tlPeriod),
            onClick: () => { S.tlPeriod = p.key === S.tlPeriod ? null : p.key; S.tlAll = false; render(); } }, b);
        }), 'Nothing yet.', 'bars')),
      bloque('Time of day', `When the key events happen, by hour, ${ZONA_NOMBRE}.`,
        lista(horas.filter(h => h.total || (h.hour >= 7 && h.hour <= 23)).map(h => bar(`${String(h.hour).padStart(2, '0')}:00`, [seg(C_TOTAL, h.total)], maxH)), 'Nothing yet.', 'bars'))),
  ];
}
/* ------------------------------------------------------------------ */
/* 💬 Feedback                                                         */
/* ------------------------------------------------------------------ */
const REPO_URL = 'https://github.com/ellokojavi/juegos-de-salon';
const FB_STAGE = {
  new: ['🆕', 'New', 'No issue yet: the next sync pass (every 5 minutes) uploads it'],
  open: ['📥', 'Open', 'An issue, no PR yet'],
  'in-pr': ['🛠️', 'In a PR', 'A PR for it is open'],
  merged: ['✅', 'Fixed', 'Its PR was merged; the issue stays open until the player is answered'],
  closed: ['🔒', 'Closed', 'The issue is closed'],
};
const FB_FILTROS = [['open', 'Not closed'], ['closed', 'Closed'], ['all', 'All']];
const FB_CANALES = [['all', 'App and email'], ['app', '🐞 App'], ['email', '✉️ Email']];

/** Every message, not only the range's, and where each stands: read the first time the section opens. */
function escucharFeedback() {
  if (S.fbTodo !== null || !S.user) return;
  S.fbTodo = {};
  S.unsubFbTodo = onValue(ref(db, 'feedback'), snap => { const first = !Object.keys(S.fbTodo || {}).length; S.fbTodo = snap.val() || {}; first ? render() : renderLive(); }, () => {});
  S.unsubFbEstado = onValue(ref(db, 'feedbackEstado'), snap => { S.fbEstado = snap.val() || {}; renderLive(); }, () => {});
}

/** Lab readiness verdicts (`flagsListas/`, owner-only), read once for Summary's attention bar (panel-ux). */
function escucharFlagsListas() {
  if (S.unsubFlagsReady || !S.user) return;
  S.unsubFlagsReady = onValue(ref(db, 'flagsListas'), snap => { S.flagsReady = snap.val() || {}; renderLive(); }, () => { S.flagsReady = {}; });
}

function filaFeedback(f) {
  const [ico, etapa, ayuda] = FB_STAGE[f.stage];
  const gh = (tipo, num, txt) => el('a', { href: `${REPO_URL}/${tipo}/${num}`, target: '_blank', rel: 'noopener' }, txt);
  const prs = f.prs.map(p => [' · ', gh('pull', p.n, `PR #${p.n}`), ` ${p.state}`, p.title ? el('span', { class: 'muted' }, ` (${p.title})`) : null]).flat();
  return el('div', { class: 'evento fb' },
    el('span', { class: 'hora' }, fechaLabel(f.at), el('br'), horaLabel(f.at)),
    el('span', { class: 'ico', title: ayuda }, ico),
    el('span', { class: 'que' },
      f.name ? quien(f.name, '') : 'Someone', f.channel === 'email' ? ' emailed hola@' : ` sent ${FEEDBACK_TIPO[f.tipo] || 'feedback'}`,
      f.game ? ` · ${gameLabel(f.game)}` : '', f.tester ? el('span', { class: 'tag' }, 'lab') : null,
      el('p', { class: 'fb-texto' }, f.text),
      el('small', {}, `${etapa}`, f.issue ? [' · ', gh('issues', f.issue, `issue #${f.issue}`)] : '', ...prs,
        f.replied ? ' · 📧 replied' : f.email ? ` · 📧 wants a reply (${f.email})` : '')));
}

function vistaFeedback() {
  escucharFeedback();
  const todas = feedbackRows(S.fbTodo || {}, S.fbEstado, 'all', S.fbCanal);
  const cuenta = countStages(todas);
  const sinResp = countNeedsReply(todas);
  const filas = S.panelUx
    ? filterFeedbackRows(todas, { bucket: S.fbFiltro, stage: S.fbStage, onlyNeedsReply: S.fbNeedsReply, query: S.fbQuery, gameName: id => (id ? gameLabel(id) : '') })
    : todas.filter(r => FILTERS[S.fbFiltro](r.stage));
  const csv = () => filas.map(f => ({ date: fechaLabel(f.at), time: horaLabel(f.at), channel: f.channel, who: f.name, kind: f.tipo, game: f.game, stage: f.stage,
    issue: f.issue || '', prs: f.prs.map(p => `#${p.n} ${p.state}`).join(' '), replied: f.replied ? 'yes' : '', text: f.text }));
  const stageTiles = STAGES.map(s => (S.panelUx
    ? tile(cuenta[s], `${FB_STAGE[s][0]} ${FB_STAGE[s][1]}`, {
      info: FB_STAGE[s][2],
      pressed: S.fbStage === s,
      onClick: () => { S.fbStage = S.fbStage === s ? null : s; render(); },
    })
    : tile(cuenta[s], `${FB_STAGE[s][0]} ${FB_STAGE[s][1]}`, { info: FB_STAGE[s][2] })));
  const barraInbox = S.panelUx ? el('div', { class: 'fb-inbox' },
    el('button', {
      type: 'button', class: 'fb-reply-chip', 'aria-pressed': String(S.fbNeedsReply),
      onClick: () => { S.fbNeedsReply = !S.fbNeedsReply; render(); },
    }, `📧 Needs reply (${n(sinResp)})`),
    el('input', {
      id: 'fb-search', type: 'search', class: 'fb-buscar', value: S.fbQuery,
      placeholder: 'Search text, player, game or #issue…', 'aria-label': 'Search feedback', autocomplete: 'off',
      onInput: e => {
        S.fbQuery = e.target.value;
        S.fbSearchPos = [e.target.selectionStart, e.target.selectionEnd];
        render();
      },
    }),
    S.fbStage || S.fbNeedsReply || S.fbQuery ? el('button', {
      type: 'button', class: 'btn btn--ghost btn--sm',
      onClick: () => { S.fbStage = null; S.fbNeedsReply = false; S.fbQuery = ''; render(); },
    }, 'Clear') : null,
  ) : null;
  return [
    ...titulo('💬 Feedback', `Every message, from the app and hola@. Status follows its GitHub issue. ${ZONA_NOMBRE}.`),
    el('div', { class: 'tiles' }, ...stageTiles),
    S.panelUx ? el('p', { class: 'muted small' }, 'Tap any stage tile above to filter by it.') : null,
    filtros(FB_FILTROS, S.fbFiltro, v => { S.fbFiltro = v; S.fbStage = null; render(); }, 'Show'),
    filtros(FB_CANALES, S.fbCanal, v => { S.fbCanal = v; render(); }, 'From'),
    barraInbox,
    conCsv(bloque(`Messages · ${n(filas.length)}`, 'Newest first. Tap an issue or a PR to open it on GitHub.',
      filas.length ? el('div', { class: 'historia' }, ...filas.map(filaFeedback)) : el('p', { class: 'empty' }, S.fbTodo && Object.keys(S.fbTodo).length ? 'Nothing here.' : 'Loading…')),
    'feedback', csv),
  ];
}

const periodLabelDia = d => new Date(d * DAY).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

/* ------------------------------------------------------------------ */
/* 📣 Campaigns (D-454)                                                */
/* ------------------------------------------------------------------ */
const ESTADO_CAMPANA = { live: ['🟢', 'Showing'], scheduled: ['🕒', 'Scheduled'], ended: ['⏹', 'Ended'], off: ['⚪', 'Off'] };
const STRIP_DAYS = 30;
// A day, or an exact moment (a campaign's `until: '2026-11-09T08:00:00Z'`, splash.js): that one with its hour, in this computer's time
const diaCorto = d => String(d).includes('T')
  ? new Date(d).toLocaleString(LOCALE, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })
  : new Date(`${d}T12:00:00`).toLocaleDateString(LOCALE, { month: 'short', day: 'numeric' });

/** Saves every switch at once: what the home page reads on its next visit. */
async function guardarCampanas(rows) {
  // Shown at once, before Firebase answers: the card, the strip and the queue follow the change
  const remote = toRemote(rows);
  S.splash = remote; S.splashMsg = 'Saving…'; render();
  try { await set(ref(db, 'splash'), remote); S.splashMsg = `Saved ✓ ${horaLabel(Date.now())}: players get it on their next visit to the home page.`; }
  catch (e) { S.splashMsg = `Not saved (${e?.code || e?.message || 'error'}). Nothing changed for players.`; }
  render();
}

/**
 * How each campaign did in the range (D-461): reach, taps and closes against the days it was shown.
 * One row per campaign shown in the range; tapping one opens its days below.
 */
const C_PLAY = 'var(--lime)', C_CLOSE = 'var(--cyan)', C_REST = 'rgba(255, 255, 255, 0.28)';
const tasa = x => (x === null ? '—' : `${Math.round(x * 100)}%`);
const unDecimal = x => (x === null ? '—' : x.toLocaleString(LOCALE, { maximumFractionDigits: 1 }));
function bloqueResultados(rows) {
  const rango = rangeOf(S.range);
  const todas = rows.map(s => campaignStats(ptDays(), s.id, rango)).filter(Boolean);
  const nombre = id => `${CAMPAIGNS[id]?.emoji || ''} ${S.splash?.[id]?.label || (CAMPAIGNS[id]?.title?.[PANEL_LANG] || CAMPAIGNS[id]?.title?.es) || id}`.trim();
  const nota = `${tituloRango()}, Pacific days (its counters carry no time, so they keep their UTC day); previews never count. Reach: phones that saw it for the first time. Tapped: taps on its Play link over reach. Finished a game: in the same tab, within 2 hours of the tap. Only the days it was shown count, so switching it off and on is fine.`;
  if (!todas.length) return bloque('📊 How they did', nota, el('p', { class: 'empty' }, S.daysLoaded ? 'No campaign was shown in this range.' : 'Loading…'));
  const elegida = todas.find(c => c.id === S.campStats) || todas[0];
  const maxR = Math.max(0, ...todas.map(c => c.reach));
  const filas = todas.map(c => {
    const b = bar(nombre(c.id), [seg(C_PLAY, c.play), seg(C_REST, Math.max(0, c.reach - c.play))], maxR,
      { cifra: c.reach, detail: `${tasa(c.ctr)} tapped · ${tasa(c.conversion)} converted · ${n(c.exposed)} ${c.exposed === 1 ? 'day' : 'days'} shown · ${unDecimal(c.reach / c.exposed)} new phones a day` });
    return el('button', { type: 'button', class: 'campana-fila', 'aria-pressed': String(c === elegida), onClick: () => { S.campStats = c.id; render(); } }, b);
  });

  const c = elegida;
  const caida = c.early && c.late !== null ? Math.round(((c.late - c.early) / c.early) * 100) : null;
  const antes = c.clipped ? ' It was already showing when this range starts: pick a longer range to count from its first day.' : '';
  const saturacion = (c.late === null
    ? `Shown ${n(c.exposed)} ${c.exposed === 1 ? 'day' : 'days'} so far: too soon to tell whether it still finds new phones.`
    : `First ${EARLY_DAYS} days shown: ${unDecimal(c.early)} new phones a day; since then ${unDecimal(c.late)} a day (${caida > 0 ? '+' : ''}${caida}%). Half its reach came in its first ${n(c.halfDays)} ${c.halfDays === 1 ? 'day' : 'days'} shown.`) + antes;
  const maxD = Math.max(0, ...c.series.map(r => r.shown));
  const dias = c.series.map(r => bar(periodLabelDia(r.day), r.off ? [] : [seg(C_PLAY, r.play), seg(C_CLOSE, r.close), seg(C_REST, Math.max(0, r.shown - r.play - r.close))], maxD,
    { cifra: r.shown, sub: r.off ? 'not shown' : `day ${r.n}`, detail: r.off ? '' : `${n(r.reach)} new phones · ${n(r.finish)} finished a game · ${tasa(r.home ? r.shown / r.home : null)} of home views` }));
  const detalle = el('div', { class: 'campana-resultado' },
    el('p', { class: 'lead' }, nombre(c.id)),
    el('div', { class: 'tiles' },
      tile(c.reach, 'phones reached', { info: `${unDecimal(c.perPhone)} windows per phone` }),
      tile(tasa(c.ctr), `tapped · ${n(c.play)}`, { info: 'of phones reached' }),
      tile(tasa(c.finishRate), `finished a game · ${n(c.finish)}`, { info: `of taps · ${tasa(c.startRate)} started one` }),
      tile(tasa(c.conversion), 'converted', { info: 'finished a game, of phones reached' }),
      tile(tasa(c.closeRate), `closed · ${n(c.close)}`, { info: 'of phones reached' }),
      tile(tasa(c.coverage), 'of home page views', { info: 'on the days it was shown' }),
      tile(tasa(c.stay3), 'stayed 3 s or more', { info: `${tasa(c.stay10)} 10 s or more` }),
      tile(c.exposed, c.exposed === 1 ? 'day shown' : 'days shown', { info: `${periodLabelDia(c.firstDay)} – ${periodLabelDia(c.lastDay)}` })),
    el('p', { class: 'muted small' }, saturacion),
    el('p', { class: 'muted small leyenda' }, el('span', { style: `color:${C_PLAY}` }, '■'), ' tapped · ', el('span', { style: `color:${C_CLOSE}` }, '■'), ' closed · ', el('span', { style: `color:${C_REST}` }, '■'), ' left without answering. Each bar is the windows shown that day.'),
    lista(dias, 'Nothing yet.', 'bars'));
  return conCsv(bloque('📊 How they did', nota, lista(filas, '', 'bars'), detalle), `campaign-${c.id}`,
    () => c.series.map(r => ({ day: new Date(r.day * DAY).toISOString().slice(0, 10), shown_day: r.n ?? '', shown: r.shown, reach: r.reach, play: r.play, start: r.start, finish: r.finish, close: r.close, under3s: r.t0, s3to10: r.t1, over10s: r.t2, home_views: r.home })));
}

/**
 * ☕ Buy me a coffee, as an always-on campaign (D-448): its funnel in the range, from invitation to
 * payment, and its days. It has no switch here: it is always in the home footer and at some endings.
 */
const C_OPEN = 'var(--yellow)';
function bloqueApoyo() {
  const c = supportStats(ptDays(), rangeOf(S.range));
  const nota = `${tituloRango()}, Pacific days (counters keep their UTC day); ?test never counts. Always on: the home footer link (not counted as shown) and an invitation at the end of some games (shown). Opened counts both.`;
  if (!c) return bloque("📊 How it did", nota, el('p', { class: 'empty' }, S.daysLoaded ? 'Nothing counted in this range.' : 'Loading…'));
  const maxD = Math.max(0, ...c.series.map(r => Math.max(r.shown, r.open)));
  const dias = c.series.map(r => bar(periodLabelDia(r.day), [seg(C_OPEN, r.open), seg(C_REST, Math.max(0, r.shown - r.open))], maxD,
    { cifra: r.open, sub: `${n(r.shown)} shown`, detail: `${n(r.pay)} to Stripe · ${n(r.thanks)} paid` }));
  return conCsv(bloque("📊 How it did", nota,
    el('div', { class: 'tiles' },
      tile(c.shown, 'invitations shown', { info: 'at the end of games' }),
      tile(c.open, `card opened · ${tasa(c.openRate)}`, { info: 'of invitations (the footer opens it too)' }),
      tile(c.pay, `went to Stripe · ${tasa(c.payRate)}`, { info: 'of cards opened' }),
      tile(c.thanks, `paid · ${tasa(c.thanksRate)}`, { info: 'of those who went to Stripe' })),
    el('p', { class: 'muted small leyenda' }, el('span', { style: `color:${C_OPEN}` }, '■'), ' card opened · ', el('span', { style: `color:${C_REST}` }, '■'), ' the rest of the invitations shown. The number is the cards opened that day, from the footer too.'),
    lista(dias, 'Nothing yet.', 'bars')), 'support',
  () => c.series.map(r => ({ day: new Date(r.day * DAY).toISOString().slice(0, 10), shown: r.shown, open: r.open, pay: r.pay, thanks: r.thanks })));
}

const PRESETS = [[7, '1 week'], [14, '2 weeks'], [30, '1 month']];
function vistaSplash(today) {
  const todas = switches({ remote: S.splash, active: SPLASH_ACTIVE, campaigns: CAMPAIGNS });
  // Archived campaigns (off for good) live in their own section at the bottom; the rest is the queue
  const rows = todas.filter(s => !s.archived);
  const archivadas = todas.filter(s => s.archived);
  const cambiar = (id, cambio) => guardarCampanas(todas.map(s => (s.id === id ? { ...s, ...cambio } : s)));
  const vivas = rows.filter(s => campaignStatus(s, today, Date.now()) === 'live');
  // The owner's label first, else the title players read
  const nombreDe = id => todas.find(r => r.id === id)?.label || CAMPAIGNS[id].title?.[PANEL_LANG] || CAMPAIGNS[id].title?.es || id;
  const cruces = overlaps(rows, today, 60);

  const resumen = el('div', { class: 'panel campanas-hoy' },
    el('p', { class: 'lead' }, vivas.length ? `Today the home page shows ${vivas.length === 1 ? 'one campaign' : `${vivas.length} campaigns, one per visit, in this order`}` : 'Today the home page shows no campaign'),
    vivas.length ? el('ol', { class: 'campanas-cola' }, vivas.map(s => el('li', {}, `${CAMPAIGNS[s.id].emoji || ''} ${nombreDe(s.id)}`))) : null,
    ...cruces.map(c => el('p', { class: 'campanas-cruce' }, `⚠️ ${c.from === c.to ? diaCorto(c.from) : `${diaCorto(c.from)}–${diaCorto(c.to)}`}: ${c.ids.length} on together. A player sees ${c.ids.map(id => `${CAMPAIGNS[id].emoji || ''} ${nombreDe(id)}`.trim()).join(', then ')}, one per visit.`)),
    S.splash === null ? el('p', { class: 'muted small' }, 'Not saved from here yet: the home page uses the list in splash.js until the first change.') : null,
    S.splashMsg ? el('p', { class: 'campanas-msg', role: 'status' }, S.splashMsg) : null);

  // The next 30 days, one row per campaign that is on: overlaps are seen at a glance
  const tiras = rows.filter(s => span(s, today, STRIP_DAYS));
  const tira = tiras.length ? el('div', { class: 'panel campanas-tira' },
    el('div', { class: 'tira-ejes muted small' }, el('span', {}, 'Today'), el('span', {}, diaCorto(dayPlus(today, 14))), el('span', {}, diaCorto(dayPlus(today, STRIP_DAYS - 1)))),
    tiras.map(s => {
      const sp = span(s, today, STRIP_DAYS);
      return el('div', { class: 'tira-fila', title: s.id },
        el('span', { class: 'tira-emoji', 'aria-hidden': 'true' }, CAMPAIGNS[s.id].emoji || '·'),
        el('span', { class: 'tira-pista' }, el('span', { class: `tira-barra${sp.open ? ' abierta' : ''}`, style: `left:${(sp.start / STRIP_DAYS) * 100}%;width:${((sp.end - sp.start + 1) / STRIP_DAYS) * 100}%` })));
    })) : null;

  const tarjetas = rows.map((s, i) => {
    const c = CAMPAIGNS[s.id];
    const st = campaignStatus(s, today, Date.now());
    const [ico, txt] = ESTADO_CAMPANA[st];
    const nombre = nombreDe(s.id);
    const titulo = c.title?.[PANEL_LANG] || c.title?.es || s.id;
    const renombrar = () => {
      const t = window.prompt('Your name for this campaign (only you see it; empty goes back to its title):', s.label || titulo);
      if (t !== null) cambiar(s.id, { label: cleanLabel(t) === titulo ? null : cleanLabel(t) });
    };
    const abrir = () => { S.campOpen.add(s.id); render(); };
    const cerrar = () => { S.campOpen.delete(s.id); render(); };
    // An off campaign folds to its emoji and title; a tap opens it (the owner's request). It stays open for this visit
    if (!s.on && !S.campOpen.has(s.id)) {
      return el('button', { type: 'button', class: 'campana-plegada', id: `campana-${s.id}`, 'aria-expanded': 'false', onClick: abrir },
        el('span', { class: 'campana-emoji', 'aria-hidden': 'true' }, c.emoji || '📣'),
        el('strong', { class: 'campana-titulo' }, nombre),
        el('span', { class: 'campana-renombrar', role: 'button', tabindex: '0', 'aria-label': `Rename ${nombre}`, title: 'Rename',
          onClick: e => { e.stopPropagation(); renombrar(); }, onKeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); renombrar(); } } }, '✏️'),
        el('span', { class: 'campana-chev', 'aria-hidden': 'true' }, '›'));
    }
    const detalle = st === 'scheduled' ? `starts ${diaCorto(s.from)}` : st === 'live' ? (s.until ? `until ${diaCorto(s.until)}` : 'no end day')
      : st === 'ended' ? `ended ${diaCorto(s.until)}` : '';
    // A start or end is a pill with the native date-and-time picker laid over it (the owner's request):
    // one tap opens the calendar and the clock. The pick is checked before it is saved (checkPick)
    const dia = (campo, label, vacio) => el('div', { class: `campana-dia${s[campo] ? ' puesto' : ''}` },
      el('span', { class: 'campana-dia-label' }, label),
      el('span', { class: 'campana-dia-valor' }, s[campo] ? diaCorto(s[campo]) : vacio),
      el('input', { type: 'datetime-local', value: toLocalInput(s[campo], campo === 'until'), 'aria-label': `${label}: ${s[campo] ? diaCorto(s[campo]) : vacio}`,
        min: campo === 'until' ? (toLocalInput(s.from) || null) : null, max: campo === 'from' ? (toLocalInput(s.until, true) || null) : null,
        // Saved when the field is left (or on Enter), not on every change: Safari fires one per part typed,
        // and the redraw after a save dropped the focus after the first one
        onClick: e => { try { e.target.showPicker(); } catch { /* no picker here: the field is edited in place */ } },
        // Enter saves; Escape puts the saved day back first, so leaving the field saves nothing
        onKeydown: e => {
          if (e.key === 'Escape') e.target.value = toLocalInput(s[campo], campo === 'until');
          if (e.key === 'Enter' || e.key === 'Escape') e.target.blur();
        },
        onBlur: e => {
          if (e.target.value === toLocalInput(s[campo], campo === 'until')) return;
          const r = checkPick(s, campo, e.target.value);
          if (r.error) { S.splashMsg = `Not saved: ${r.error}`; e.target.value = toLocalInput(s[campo], campo === 'until'); render(); return; }
          cambiar(s.id, { [campo]: r.value });
        } }),
      s[campo] ? el('button', { type: 'button', class: 'campana-dia-x', 'aria-label': `${label}: ${vacio}`, title: vacio, onClick: () => cambiar(s.id, { [campo]: null }) }, '✕') : null);
    const base = s.from && diaDe(s.from) > today ? diaDe(s.from) : today;
    return el('article', { class: `campana campana--con-vista campana--${st}${S.campFoco === s.id ? ' campana--foco' : ''}`, id: `campana-${s.id}` },
      el('header', { class: 'campana-cabeza' },
        // Its place in the queue, left of the emoji, compact (the owner's request)
        el('span', { class: 'campana-orden', role: 'group', 'aria-label': `Order: ${i + 1} of ${rows.length}` },
          el('button', { type: 'button', class: 'icono-btn', disabled: i === 0, 'aria-label': 'Move up', onClick: () => guardarCampanas([...move(rows, s.id, -1), ...archivadas]) }, '↑'),
          el('span', { class: 'campana-pos', title: `${i + 1} of ${rows.length}` }, `${i + 1}/${rows.length}`),
          el('button', { type: 'button', class: 'icono-btn', disabled: i === rows.length - 1, 'aria-label': 'Move down', onClick: () => guardarCampanas([...move(rows, s.id, 1), ...archivadas]) }, '↓')),
        el('span', { class: 'campana-emoji', 'aria-hidden': 'true' }, c.emoji || '📣'),
        el('div', { class: 'campana-nombre' },
          el('span', { class: 'campana-titulo-fila' },
            s.on ? el('strong', { class: 'campana-titulo' }, nombre)
              : el('button', { type: 'button', class: 'campana-titulo campana-plegar', 'aria-expanded': 'true', onClick: cerrar }, nombre),
            el('button', { type: 'button', class: 'campana-renombrar', 'aria-label': `Rename ${nombre}`, title: 'Rename', onClick: renombrar }, '✏️')),
          s.label ? el('span', { class: 'campana-langs' }, `Players see: ${titulo}`) : null,
          el('span', { class: `campana-estado estado-${st}` }, `${ico} ${txt}`, detalle ? el('span', { class: 'campana-detalle' }, ` · ${detalle}`) : null),
          c.langs ? el('span', { class: 'campana-langs' }, `${c.langs.join(' · ').toUpperCase()} only`) : null,
          // A campaign for regulars reaches fewer phones than "live" suggests (D-458)
          c.audience === 'regulars' ? el('span', { class: 'campana-langs' }, `Regulars only: ${REGULARS.days}+ days in 4 weeks${REGULARS.games ? `, ${REGULARS.games}+ games` : ''}, not paid`) : null),
        el('label', { class: 'interruptor' },
          el('input', { type: 'checkbox', role: 'switch', checked: s.on, 'aria-label': `${nombre} on`, onChange: e => cambiar(s.id, { on: e.target.checked }) }),
          el('span', { class: 'interruptor-pista', 'aria-hidden': 'true' }))),
      el('div', { class: 'campana-dias' }, dia('from', 'Starts', 'Now'), el('span', { class: 'campana-flecha', 'aria-hidden': 'true' }, '→'), dia('until', 'Ends', 'Never')),
      // A preset only fills the end day: the day stays editable, and an end day no preset gives is Custom
      el('div', { class: 'campana-segmento', role: 'group', 'aria-label': 'End in' },
        ...PRESETS.map(([d, t]) => {
          const fin = dayPlus(base, d - 1);
          return el('button', { type: 'button', 'aria-pressed': s.until === fin ? 'true' : 'false', onClick: () => cambiar(s.id, { on: true, until: fin }) }, t);
        }),
        el('button', { type: 'button', 'aria-pressed': s.until && !PRESETS.some(([d]) => s.until === dayPlus(base, d - 1)) ? 'true' : 'false',
          onClick: e => { const i = e.currentTarget.closest('.campana')?.querySelector('.campana-dia:last-of-type input'); try { i?.showPicker(); } catch { i?.focus(); } } }, 'Custom')),
      el('footer', { class: 'campana-pie' },
        el('span', { class: 'campana-vistas' },
          el('a', { class: 'campana-preview', href: `../?splash=${encodeURIComponent(s.id)}`, target: '_blank', rel: 'noopener' }, 'Live Preview 🔎')),
        el('button', { type: 'button', class: 'campana-archivar', 'aria-label': `Archive ${nombre}`,
          onClick: () => { S.campOpen.delete(s.id); guardarCampanas(archive(todas, s.id, true)); } }, '🗄️ Archive')),
      vistazo(s.id, nombre, S.campPeek.has(s.id)));
  });

  return [
    el('p', { class: 'muted small' }, 'The splash over the home page. Each player sees a campaign once; with several on, one per visit, top first. New campaigns are made by asking Claude; here they are switched, dated, ordered and renamed (✏️, only you see the name).'),
    resumen, tira, bloqueResultados(todas), tarjetas,
    archivadas.length ? el('section', { class: 'campanas-archivadas', 'aria-label': 'Archived campaigns' },
      el('h3', {}, `🗄️ Archived (${archivadas.length})`),
      el('p', { class: 'muted small' }, 'Off for good and out of the queue. Tap one to preview it; bring it back to switch it on again, and it returns off, at the end of the list.')) : null,
    // Each archived campaign is a row that opens into its preview (the owner's request). The rows sit at the
    // top level of the view, like the queue's cards, so an open preview survives the redraws (pintarVista)
    ...archivadas.map(s => archivada(s, nombreDe(s.id), () => { S.campOpen.delete(s.id); guardarCampanas(archive(todas, s.id, false)); })),
  ];
}

/* An archived campaign: folded to its emoji, title and ↩︎ Unarchive; a tap on the title opens it into
   the same still preview the queue's cards have (▶ plays it) and its Live Preview link */
function archivada(s, nombre, desarchivar) {
  const c = CAMPAIGNS[s.id];
  const abierta = S.campOpen.has(s.id);
  const alternar = () => { if (abierta) S.campOpen.delete(s.id); else S.campOpen.add(s.id); render(); };
  const volver = el('button', { type: 'button', class: 'campana-preview campana-desarchivar', 'aria-label': `Unarchive ${nombre}`, onClick: desarchivar }, '↩︎ Unarchive');
  const abrir = el('button', { type: 'button', class: 'campana-archivada-abrir', 'aria-expanded': abierta ? 'true' : 'false', 'aria-label': `${abierta ? 'Close' : 'Preview'} ${nombre}`, onClick: alternar },
    el('span', { class: 'campana-emoji', 'aria-hidden': 'true' }, c.emoji || '📣'),
    el('strong', { class: 'campana-titulo' }, nombre),
    el('span', { class: 'campana-chev', 'aria-hidden': 'true' }, '›'));
  if (!abierta) return el('div', { class: 'campana-archivada', id: `campana-${s.id}` }, abrir, volver);
  return el('article', { class: 'campana campana--con-vista campana--archivada', id: `campana-${s.id}` },
    el('header', { class: 'campana-cabeza' }, abrir),
    el('footer', { class: 'campana-pie' },
      el('span', { class: 'campana-vistas' },
        el('a', { class: 'campana-preview', href: `../?splash=${encodeURIComponent(s.id)}`, target: '_blank', rel: 'noopener' }, 'Live Preview 🔎')),
      volver),
    vistazo(s.id, nombre, S.campPeek.has(s.id)));
}

/* A look at a splash without leaving the panel, in a column at the card's right (the owner's request):
   the real home page with that campaign forced (`?splash=`, which records nothing), drawn at phone size
   and shrunk. It shows still (`&paused`) until ▶ is pressed, like a video; then it plays for this visit */
function vistazo(id, nombre, playing) {
  const play = () => { S.campPeek.add(id); render(); };
  // The preview checks itself (splashHealth, the owner's request): ✓ when the window looks right, ⚠️ with
  // what is wrong otherwise, so a campaign is not switched on looking broken
  // Silent while it checks and when all is right (the owner's request): it speaks only to warn
  const salud = el('p', { class: 'vistazo-salud muted small', role: 'status', hidden: true });
  const frame = el('iframe', { src: `../?splash=${encodeURIComponent(id)}${playing ? '' : '&paused'}`, title: `${nombre}: splash preview`, tabindex: '-1', loading: 'lazy' });
  frame.addEventListener('load', () => revisarVistazo(frame, salud));
  return el('div', { class: 'vistazo' },
    el('div', { class: 'vistazo-marco', 'data-play': playing ? '1' : '0' }, frame,
      playing ? null : el('button', { type: 'button', class: 'vistazo-play', 'aria-label': `Play ${nombre}`, title: 'Play', onClick: play },
        el('span', { 'aria-hidden': 'true' }))),
    salud);
}

/* Waits for the window inside the preview (up to 6 s) and writes what splashHealth finds under it */
function revisarVistazo(frame, salud) {
  const t0 = Date.now();
  const tick = () => {
    let doc = null;
    try { doc = frame.contentDocument; } catch { /* another origin: nothing to read */ }
    const card = doc?.querySelector('.splash');
    if (!card && Date.now() - t0 < 6000) return setTimeout(tick, 250);
    // a moment for its fonts, clip and fit (evenHeroMargins) to settle
    setTimeout(() => {
      // read again: the page inside may have navigated (its `?splash` dropped from the address) meanwhile
      let now = null;
      try { now = frame.contentDocument; } catch { /* another origin */ }
      if (!now?.defaultView) return;
      const issues = splashHealth(now);
      salud.textContent = issues.length ? `⚠️ ${issues.join(' · ')}` : '';
      salud.hidden = !issues.length;
      salud.classList.toggle('vistazo-salud--mal', issues.length > 0);
    }, 900);
  };
  tick();
}

/* 🧩 Site features and 🎨 skins (D-477): `controls/`, read by the site through assets/js/controls.js */
async function guardarControl(path, value) {
  S.controlsMsg = 'Saving…'; render();
  try { await set(ref(db, `controls/${path}`), value); S.controlsMsg = `Saved ✓ ${horaLabel(Date.now())}: players get it on their next visit to the home page.`; }
  catch (e) { S.controlsMsg = `Not saved (${e?.code || e?.message || 'error'}). Nothing changed for players.`; }
  render();
}
const msgControles = () => (S.controlsMsg ? el('p', { class: 'campanas-msg', role: 'status' }, S.controlsMsg) : null);
const interruptor = (on, label, cambiar) => el('label', { class: 'interruptor' },
  el('input', { type: 'checkbox', role: 'switch', checked: on, 'aria-label': label, onChange: e => cambiar(e.target.checked) }),
  el('span', { class: 'interruptor-pista', 'aria-hidden': 'true' }));

/** The site's fixed features, each part with its own switch. Only ☕ today; a new one is a row here and in controls.js. */
const FUNCIONES = {
  support: {
    emoji: '☕', name: () => SUPPORT_TEXTS[PANEL_LANG].title, lab: '../?support=open',
    parts: [['footer', 'Home page footer link', 'Under 💬 Suggestions and comments, on every visit.'],
      ['endings', 'Invitation at the end of games', 'After 5 games, at most once a week, never with the inbox link. Follows the switch from the player’s next home page visit.']],
  },
};
function vistaFunciones() {
  const tarjetas = Object.entries(FUNCIONES).map(([id, f]) => {
    const saved = S.controls?.features?.[id] || {};
    const on = p => saved[p] !== false;
    const vivas = f.parts.filter(([p]) => on(p)).length;
    const st = vivas ? 'live' : 'off';
    const cambiar = (p, v) => guardarControl(`features/${id}`, { ...Object.fromEntries(f.parts.map(([q]) => [q, on(q)])), [p]: v, at: Date.now() });
    return el('article', { class: `campana campana--${st}` },
      el('header', { class: 'campana-cabeza' },
        el('span', { class: 'campana-emoji', 'aria-hidden': 'true' }, f.emoji),
        el('div', { class: 'campana-nombre' },
          el('strong', { class: 'campana-titulo' }, f.name()),
          el('span', { class: `campana-estado estado-${st}` }, vivas ? `🟢 Always on · ${vivas} of ${f.parts.length} places` : '⚪ Off everywhere'))),
      ...f.parts.map(([p, label, nota]) => el('div', { class: 'control-parte' },
        el('div', {}, el('strong', {}, label), el('p', { class: 'muted small' }, nota)),
        interruptor(on(p), `${label} on`, v => cambiar(p, v)))),
      el('footer', { class: 'campana-pie' }, el('span'), el('a', { class: 'campana-preview', href: f.lab, target: '_blank', rel: 'noopener' }, 'Live Preview 🔎')));
  });
  return [el('p', { class: 'muted small' }, 'Permanent parts of the site: switch each place they show on or off. How they did is below.'),
    msgControles(), ...tarjetas, bloqueApoyo()];
}

const MODO_SKIN = [['yearly', 'Every year'], ['dates', 'These days'], ['off', 'Off']];
const mmddCorto = d => diaCorto(`2026-${d}`);
function vistaSkins(today) {
  const rows = skinRows({ remote: S.controls?.skins, templates: SKINS, today });
  const guardar = (s, cambio) => guardarControl(`skins/${s.id}`, skinToRemote({ ...s, ...cambio }));
  const tarjetas = rows.map(s => {
    const t = SKINS[s.id];
    const [ico, txt] = ESTADO_CAMPANA[s.status];
    const nombre = s.id[0].toUpperCase() + s.id.slice(1);
    const detalle = !s.days ? '' : s.status === 'live' ? (s.days.to ? `until ${diaCorto(s.days.to)}` : 'no end day')
      : s.status === 'scheduled' ? `starts ${diaCorto(s.days.from)}` : `ended ${diaCorto(s.days.to)}`;
    const dia = (campo, label, vacio) => el('div', { class: `campana-dia${s[campo] ? ' puesto' : ''}` },
      el('span', { class: 'campana-dia-label' }, label),
      el('span', { class: 'campana-dia-valor' }, s[campo] ? diaCorto(s[campo]) : vacio),
      el('input', { type: 'date', value: (s[campo] || '').slice(0, 10), 'aria-label': `${label}: ${s[campo] ? diaCorto(s[campo]) : vacio}`,
        min: campo === 'until' ? s.from || null : null, max: campo === 'from' ? s.until || null : null,
        onChange: e => guardar(s, { [campo]: e.target.value || null }) }));
    // "These days" starts from its next yearly run, so one tap keeps the dates it already had
    const elegir = m => guardar(s, m === 'dates' && !s.from ? { mode: m, from: s.days?.from || today, until: s.days?.to || null } : { mode: m });
    return el('article', { class: `campana campana--${s.status}` },
      el('header', { class: 'campana-cabeza' },
        el('span', { class: 'campana-emoji', 'aria-hidden': 'true' }, t.icon?.emoji || '🎨'),
        el('div', { class: 'campana-nombre' },
          el('strong', { class: 'campana-titulo' }, nombre),
          el('span', { class: `campana-estado estado-${s.status}` }, `${ico} ${txt}`, detalle ? el('span', { class: 'campana-detalle' }, ` · ${detalle}`) : null),
          el('span', { class: 'campana-langs' }, `Its days: ${mmddCorto(s.yearly.from)} – ${mmddCorto(s.yearly.to)}, every year`),
          s.public ? null : el('span', { class: 'campana-langs' }, '🧪 In the lab: off until you open its Live Preview'))),
      el('div', { class: 'campana-segmento', role: 'group', 'aria-label': 'When' },
        ...MODO_SKIN.map(([m, l]) => el('button', { type: 'button', 'aria-pressed': String(s.mode === m), onClick: () => elegir(m) }, l))),
      s.mode === 'dates' ? el('div', { class: 'campana-dias' }, dia('from', 'Starts', 'Today'), el('span', { class: 'campana-flecha', 'aria-hidden': 'true' }, '→'), dia('until', 'Ends', 'Never')) : null,
      el('footer', { class: 'campana-pie' }, el('span'), el('a', { class: 'campana-preview', href: `../?season=${encodeURIComponent(s.id)}`, target: '_blank', rel: 'noopener' }, 'Live Preview 🔎')));
  });
  return [el('p', { class: 'muted small' }, 'The home page dressed for a date (D-457), never the games. Each skin comes on by its own days every year; move it or switch it off here. New ones: ask Claude.'),
    msgControles(), ...tarjetas];
}

/**
 * 📣 Campaigns: the one place for everything temporary or switchable on the site (D-477), in three
 * tabs, with today's state of all three on top.
 */
function vistaCampanas(now) {
  const today = todayOf(now);
  if (S.splash === undefined || S.controls === undefined) return [el('p', { class: 'muted' }, 'Loading…')];
  const splashVivas = switches({ remote: S.splash, active: SPLASH_ACTIVE, campaigns: CAMPAIGNS }).filter(s => campaignStatus(s, today, Date.now()) === 'live').length;
  const skinViva = skinRows({ remote: S.controls?.skins, templates: SKINS, today }).filter(s => s.status === 'live');
  const funciones = Object.entries(FUNCIONES).map(([id, f]) => [f, f.parts.filter(([p]) => S.controls?.features?.[id]?.[p] !== false).length]);
  const TABS = [
    ['splash', '📣 Splash screens', splashVivas ? `${splashVivas} showing` : 'none showing'],
    ['features', '🧩 Site features', funciones.map(([f, k]) => `${f.emoji} ${k ? 'on' : 'off'}`).join(' · ')],
    ['skins', '🎨 Site skins', skinViva.length ? skinViva.map(s => `${SKINS[s.id].icon?.emoji || '🎨'} on`).join(' · ') : 'none on'],
  ];
  const tab = TABS.some(([k]) => k === S.campTab) ? S.campTab : 'splash';
  const pestanas = el('div', { class: 'campanas-tabs', role: 'tablist', 'aria-label': 'Kind' },
    ...TABS.map(([k, l, hoy]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), onClick: () => { S.campTab = k; render(); } },
      el('span', { class: 'campanas-tab-nombre' }, l), el('span', { class: 'campanas-tab-hoy' }, hoy))));
  const cuerpo = tab === 'features' ? vistaFunciones() : tab === 'skins' ? vistaSkins(today) : vistaSplash(today);
  return [...titulo('📣 Campaigns', 'Everything temporary or switchable on the site, in one place. Each tab says what is on today.'), pestanas, ...cuerpo];
}

/* ------------------------------------------------------------------ */
/* Navegación                                                          */
/* ------------------------------------------------------------------ */
/** Ícono y nombre de cada sección. El de The Cup sale del registro de juegos (C-16). */
const SECCION = {
  resumen: ['📊', 'Summary'],
  wbr: ['📋', 'WBR'],
  reporte: ['🎮', 'Games'],
  timeline: ['🕑', 'Timeline'],
  grupo: ['👥', 'Group'],
  individuales: ['🧍', 'Individual'],
  torneo: TORNEO ? [TORNEO.emoji, TORNEO.name[PANEL_LANG] || TORNEO.name.es] : ['🏆', 'Tournament'],
  unoaldia: ['📅', 'One a Day'],
  usuarios: ['🌎', 'Users'],
  perfil: ['🎖️', 'Profile'],
  trafico: ['📈', 'Traffic'],
  salud: ['🩺', 'Health'],
  feedback: ['💬', 'Feedback'],
  campanas: ['📣', 'Campaigns'],
  llaves: ['🔑', 'Lab keys'],
  pantallas: ['📱', 'Screens'],
};

/* 🔑 Lab keys (D-345): `labsLlaves/<fingerprint>` = label, the same the terminal's labs-key.mjs writes */
function escucharLlaves() {
  if (S.unsubKeys) return;
  S.unsubKeys = onValue(ref(db, 'labsLlaves'), snap => { S.llaves = snap.val() || {}; render(); }, () => { S.llaves = {}; S.llavesMsg = 'This account cannot read the keys.'; render(); });
  get(ref(db, 'labsUso')).then(snap => { S.labsUso = snap.val() || {}; render(); }, () => { S.labsUso = {}; });
}

async function crearLlave(label) {
  const problema = labelProblem(label, Object.values(S.llaves || {}));
  if (problema) { S.llavesMsg = problema; render(); return; }
  const key = newKey(label);
  S.llavesMsg = 'Saving…'; render();
  try {
    await set(ref(db, `labsLlaves/${await fingerprint(key)}`), label);
    S.llaveNueva = { label, link: linkOf(key) };
    S.llavesMsg = '';
  } catch (e) { S.llavesMsg = `Not saved (${e?.code || e?.message || 'error'}).`; }
  render();
}

async function quitarLlave(r) {
  if (!confirm(`Remove ${r.label}'s key? Their link stops opening the lab right away.`)) return;
  try { await set(ref(db, `labsLlaves/${r.fingerprint}`), null); S.llavesMsg = `${r.label}'s key removed ✓`; }
  catch (e) { S.llavesMsg = `Not removed (${e?.code || e?.message || 'error'}).`; }
  if (S.llaveNueva?.label === r.label) S.llaveNueva = null;
  render();
}

const LLAVE_ESTADO = { active: ['🟢', 'Active'], quiet: ['🟡', 'Quiet'], never: ['⚪', 'Never used'] };

function vistaLlaves(now) {
  escucharLlaves();
  const filas = S.llaves ? keyRows(S.llaves, S.labsUso || {}, now) : null;
  const nueva = S.llaveNueva;
  const input = el('input', { type: 'text', maxlength: '24', placeholder: 'Name or nickname', 'aria-label': 'Who the key is for', autocomplete: 'off' });
  const crear = el('form', { class: 'llaves-crear', onSubmit: e => { e.preventDefault(); input.blur(); crearLlave(input.value.trim()); } },
    input, el('button', { class: 'btn', type: 'submit' }, '➕ New key'));
  const copiar = async () => { try { await navigator.clipboard.writeText(nueva.link); S.llavesMsg = 'Link copied ✓'; } catch (_) { S.llavesMsg = 'Copy it by hand.'; } render(); };
  const compartir = () => navigator.share?.({ title: 'Juegos de Salón · Labs', url: nueva.link }).catch(() => {});
  return [
    ...titulo('🔑 Lab keys', `Each person who tries the lab has their own link. Only a fingerprint is kept: a new link is shown once, here. A key works the moment it is created and stops the moment it is removed. Use is the last day the key turned on a lab feature (${ACTIVE_DAYS} days or less: active).`),
    bloque('Give a key', 'The name is visible in the panel only: initials or a nickname.',
      crear,
      nueva ? el('div', { class: 'llaves-nueva', role: 'status' },
        el('p', {}, `Link for ${nueva.label}. Copy it now: it will not be shown again.`),
        el('input', { type: 'text', readonly: true, value: nueva.link, 'aria-label': 'The new link', onFocus: e => e.target.select() }),
        el('div', { class: 'llaves-acciones' },
          el('button', { class: 'btn', type: 'button', onClick: copiar }, '📋 Copy'),
          navigator.share ? el('button', { class: 'btn', type: 'button', onClick: compartir }, '📤 Share') : null,
          el('button', { class: 'btn', type: 'button', onClick: () => { S.llaveNueva = null; render(); } }, 'Done'))) : null,
      S.llavesMsg ? el('p', { class: 'campanas-msg', role: 'status' }, S.llavesMsg) : null),
    bloque(`Keys · ${filas ? n(filas.length) : '…'}`, 'Most recently used first. A lost link cannot be recovered: remove it and give a new one.',
      !filas ? el('p', { class: 'empty' }, 'Loading…')
        : !filas.length ? el('p', { class: 'empty' }, 'No keys yet.')
          : el('table', { class: 'llaves' },
            el('thead', {}, el('tr', {}, el('th', {}, 'Who'), el('th', {}, 'Status'), el('th', {}, 'Last use'), el('th', {}, ''))),
            el('tbody', {}, ...filas.map(r => el('tr', {},
              el('td', {}, r.label),
              el('td', {}, `${LLAVE_ESTADO[r.status][0]} ${LLAVE_ESTADO[r.status][1]}`),
              el('td', { title: r.flags ? `${r.flags} lab feature(s) tried` : '' }, r.lastDay === null ? '—' : fechaLabel(r.lastDay * DAY_MS)),
              el('td', {}, el('button', { class: 'btn', type: 'button', 'aria-label': `Remove ${r.label}'s key`, onClick: () => quitarLlave(r) }, '🗑 Remove'))))))),
  ];
}

/* ------------------------------------------------------------------ */
/* 🎖️ Profile (D-615): who opens the player profile and what it moves   */
/* ------------------------------------------------------------------ */
/** The named use (`perfilUso/`, owner-only), the players created since a month before the launch, and the names. */
function leerPerfil() {
  if (S.perfilUso !== undefined) return;
  S.perfilUso = null; S.perfilJugadores = null; S.perfilNombres = S.perfilNombres || {};
  get(ref(db, 'perfilUso')).then(snap => { S.perfilUso = snap.val() || {}; nombresPerfil(); render(); },
    () => { S.perfilUso = {}; S.perfilMsg = 'This account cannot read perfilUso/ (are the rules published?).'; render(); });
  get(query(ref(db, 'jugadores'), orderByChild('at'), startAt((LAUNCH_DAY - PERFIL_ANTES) * DAY_MS))).then(snap => {
    S.perfilJugadores = Object.fromEntries(Object.entries(snap.val() || {}).map(([jid, p]) => [jid, { at: p?.at, n: p?.n }]));
    for (const [jid, p] of Object.entries(S.perfilJugadores)) if (p.n) S.perfilNombres[jid] = p.n;
    render();
  }, () => { S.perfilJugadores = {}; S.perfilMsg = 'This account cannot list the players (are the rules published?).'; render(); });
}
/** The public name of each player in `perfilUso/` that the list of new players did not bring. */
function nombresPerfil() {
  for (const jid of Object.keys(S.perfilUso || {})) {
    if (S.perfilNombres[jid] || !/^[a-z0-9]{8}$/.test(jid)) continue;
    get(ref(db, `jugadores/${jid}/n`)).then(s => { if (s.val()) { S.perfilNombres[jid] = s.val(); renderSoon(); } }, () => {});
  }
}
/** Days read before the launch, to compare. */
const PERFIL_ANTES = 28;
const C_GUEST = 'var(--yellow)', C_SIGNED = 'var(--cyan)', C_PROFILE = 'var(--lime)', C_OTHER = 'var(--purple)';
const pctPerfil = x => (x === null || x === undefined ? '—' : `${(x * 100).toLocaleString(LOCALE, { maximumFractionDigits: x < 0.1 ? 1 : 0 })}%`);
const promedio = x => (x === null ? '—' : x.toLocaleString(LOCALE, { maximumFractionDigits: 1 }));

function vistaPerfil(now) {
  leerPerfil();
  const rango = rangeOf(S.range), antes = rangoAnterior(rango);
  const pt = ptDays(), hoy = pacificDay(now);
  const desde = countedSince(pt);
  const nota = 'The player profile (/profile/), for everyone since 2026-11-23 (03:33 UTC). Visits and what is used there are counted for guests and players alike, without names; the table of names is only players signed in, by the name they show on the rankings (D-615). Pacific days.';
  const p = pulse(pt, rango, antes);
  const d7 = distinct(pt, { from: hoy - 6, to: hoy }), d30 = distinct(pt, { from: hoy - 29, to: hoy });
  const porDia = pulseByDay(pt, rango);
  const periodos = groupDays(porDia, rango.grano);
  const maxV = Math.max(0, ...periodos.map(x => x.visits || 0));
  const quienes = S.perfilUso ? whoRows(S.perfilUso, S.perfilNombres, rango) : null;
  const usos = eventTotals(pt, rango);
  const maxU = Math.max(0, ...USES.map(([k]) => usos[k] || 0)), maxVia = Math.max(0, ...VIAS.map(([k]) => usos[k] || 0));
  const cuentas = accountsByDay(pt, S.perfilJugadores || {}, { from: LAUNCH_DAY - PERFIL_ANTES, to: hoy }, pacificDay);
  const ba = beforeAfter(cuentas, { today: hoy, span: PERFIL_ANTES });
  const vuelta = returns(pt, { from: Math.max(rango.from, desde ?? Infinity), to: rango.to, today: hoy });
  const enRango = cuentas.filter(c => c.day >= rango.from && c.day <= rango.to);
  const maxC = Math.max(0, ...enRango.map(c => Math.max(c.created, c.createProfile + c.createOther, c.signinProfile + c.signinOther)));
  const csvQuien = () => (quienes || []).map(r => ({ player: r.name, jid: r.jid, first: r.first, last: r.last, days: r.days, ...Object.fromEntries(COLUMNS.map(([c, l]) => [l, r[c]])) }));
  return [
    ...titulo(`🎖️ Profile · ${tituloRango()}`, nota),
    desde === null || desde > rango.from ? el('p', { class: 'muted small' }, desde === null
      ? 'No profile use recorded yet: counting starts with this version, so nothing before it is known.'
      : `Counted since ${dayLabel(desde)}: nothing about the profile is recorded before that.`) : null,
    S.perfilMsg ? el('p', { class: 'campanas-msg', role: 'status' }, S.perfilMsg) : null,
    franja('pulso'),
    el('div', { class: 'tiles' },
      tile(p.visits, 'profile visits', { cambio: vs(p.visits, p.visitsPrev) }),
      tile(p.browsers, 'browsers that opened it', { cambio: vs(p.browsers, p.prev.browsers) }),
      tile(pctPerfil(p.share), `of the ${n(p.active)} active browsers opened it`),
      tile(d7.browsers, `browsers in the last 7 days (${pctPerfil(d7.share)} of active)`),
      tile(d30.browsers, `browsers in the last 30 days (${pctPerfil(d30.share)} of active)`),
      tile(quienes ? quienes.length : '…', 'signed-in players who opened it'),
    ),
    conCsv(bloque({ dia: 'Visits per day', semana: 'Visits per week', mes: 'Visits per month' }[rango.grano],
      'Each page load of the profile: guests (yellow) and signed-in players (cyan). On the right, the browsers that opened it and their share of the active ones that day.',
      lista(periodos.map(x => bar(x.label, [seg(C_GUEST, x.guests || 0), seg(C_SIGNED, x.signed || 0)], maxV,
        { detail: rango.grano === 'dia' ? `${n(x.browsers)} browsers · ${pctPerfil(x.share)} of ${n(x.active)} active` : `${n(x.browsers)} browser-days` })), 'Nothing yet.', 'bars')),
    'profile-visits', porDia.map(x => ({ date: dayLabel(x.day), visits: x.visits, guests: x.guests, signed: x.signed, browsers: x.browsers, active: x.active }))),
    franja('diag'),
    conCsv(bloque(`Who · ${quienes ? n(quienes.length) : '…'}`, 'Signed-in players with a visit in the range, most recent first. First and last are any day; the rest is the range: days with a visit, visits, taps on 🎖️ badges, 🏅 rankings and ⚙️ settings, 👀 other players\' sheets, 🪞 «Ver cómo me ven los demás», 🏆→ «Ver mis logros» in an achievement window, and whether they signed in or created their account here.',
      !quienes ? el('p', { class: 'empty' }, 'Loading…') : !quienes.length ? el('p', { class: 'empty' }, 'No signed-in player opened it in this range.')
        : el('div', { class: 'pant-scroll' }, el('table', { class: 'pant perfil-quien' },
          el('thead', {}, el('tr', {}, el('th', {}, 'Player'), el('th', {}, 'First'), el('th', {}, 'Last'), el('th', { class: 'num' }, 'Days'), ...COLUMNS.map(([, l]) => el('th', { class: 'num' }, l)))),
          el('tbody', {}, ...quienes.map(r => el('tr', {},
            el('th', { scope: 'row' }, r.name), el('td', {}, r.first.slice(5)), el('td', {}, r.last.slice(5)), el('td', { class: 'num' }, n(r.days)),
            ...COLUMNS.map(([c]) => el('td', { class: 'num' }, r[c] ? n(r[c]) : '')))))))),
    'profile-who', csvQuien),
    el('div', { class: 'grid2' },
      conCsv(bloque('What is used', 'Taps in the range, guests and players. The achievement window counts on any page; the rest only on the profile.',
        lista(USES.map(([k, l]) => bar(l, [seg(C_SIGNED, usos[k] || 0)], maxU)), 'Nothing yet.', 'bars')),
      'profile-use', USES.map(([k, l]) => ({ what: l, taps: usos[k] || 0 }))),
      conCsv(bloque('Way in', 'Where each visit came from: the pill, its bubble or an achievement window leave a mark in the tab; otherwise a link on the site or straight in.',
        lista(VIAS.map(([k, l]) => bar(l, [seg(C_PROFILE, usos[k] || 0)], maxVia)), 'Nothing yet.', 'bars')),
      'profile-way-in', VIAS.map(([k, l]) => ({ way: l, visits: usos[k] || 0 })))),
    franja('tend'),
    conCsv(bloque('Moving the needle: accounts', `Per day on average, ${n(ba.before.days)} whole days before the launch against ${n(ba.after.days)} after (the launch day and today left out). Created counts every account by its creation date, wherever it was made. Created and signed in by place (the profile or elsewhere: home, covers, One a Day, rankings, La Copa) are counted only since this version: before it they are unknown, not zero.`,
      el('div', { class: 'pant-scroll' }, el('table', { class: 'pant' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Per day'), el('th', { class: 'num' }, 'Before'), el('th', { class: 'num' }, 'After'))),
        el('tbody', {}, ...[['created', 'Accounts created'], ['createProfile', '… on the profile'], ['createOther', '… elsewhere'], ['signinProfile', 'Sign-ins on the profile'], ['signinOther', 'Sign-ins elsewhere']].map(([k, l]) =>
          el('tr', {}, el('th', { scope: 'row' }, l), el('td', { class: 'num' }, k === 'created' ? promedio(ba.before[k]) : '—'), el('td', { class: 'num' }, promedio(ba.after[k]))))))),
      el('p', { class: 'muted small leyenda' }, el('span', { style: `color:${C_OTHER}` }, '■'), ' created (all) · ', el('span', { style: `color:${C_PROFILE}` }, '■'), ' on the profile · ', el('span', { style: `color:${C_SIGNED}` }, '■'), ' signed in on the profile · ', el('span', { style: `color:${C_GUEST}` }, '■'), ' signed in elsewhere'),
      lista(enRango.map(c => el('div', {}, bar(dayLabel(c.day), [seg(C_OTHER, c.created)], maxC, { sub: c.counted ? `${n(c.createProfile)} on the profile` : '' }),
        c.counted ? bar('', [seg(C_SIGNED, c.signinProfile), seg(C_GUEST, c.signinOther)], maxC, { detail: `sign-ins: ${n(c.signinProfile)} profile · ${n(c.signinOther)} elsewhere` }) : null)), 'Nothing yet.', 'bars')),
    'profile-accounts', cuentas.map(c => ({ date: dayLabel(c.day), created: c.created, created_profile: c.counted ? c.createProfile : '', created_elsewhere: c.counted ? c.createOther : '', signin_profile: c.counted ? c.signinProfile : '', signin_elsewhere: c.counted ? c.signinOther : '' }))),
    bloque('Moving the needle: coming back', 'Of the browsers active on a day of the range, those that opened the profile that day against those that did not: active again the next day, and on any of the next 7. Only days whose window is over. Those who open the profile were already more engaged, so a gap here is a hint, not proof that the profile brings them back.',
      el('div', { class: 'pant-scroll' }, el('table', { class: 'pant' },
        el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', { class: 'num' }, 'Next day'), el('th', { class: 'num' }, 'Within 7 days'))),
        el('tbody', {}, ...[['visitors', 'Opened the profile'], ['others', 'Did not']].map(([k, l]) => el('tr', {}, el('th', { scope: 'row' }, l),
          ...['next', 'week'].map(w => el('td', { class: 'num' }, vuelta[k][w].of ? `${pctPerfil(vuelta[k][w].rate)} of ${n(vuelta[k][w].of)}` : '—')))))))),
  ];
}

/*
 * On a phone, five tabs and ☰ More (lab: #seccion-panel-nav-more): the rest open in a sheet, in groups.
 * A computer keeps the whole column.
 * Behind `panel-ux` (lab: #seccion-panel-ux), desktop groups the sidebar with its own scroll and mobile
 * separates Controls (Campaigns, Lab keys, Labs) from Diagnostics.
 */
const NAV_TABS = ['resumen', 'wbr', 'timeline', 'feedback'];
const NAV_GROUPS = [['Players', ['grupo', 'individuales', 'usuarios', 'perfil']], ['Games', ['reporte', 'torneo', 'unoaldia']], ['Owner', ['trafico', 'pantallas', 'salud', 'campanas', 'llaves', 'labs']]];
// Every section is on the bar or under ☰ More: one left out of both could not be reached on a phone
for (const sec of SECCIONES) if (!NAV_TABS.includes(sec) && !NAV_GROUPS.some(([, secs]) => secs.includes(sec))) console.error(`panel: ${sec} is neither a tab nor under More`);
flag('panel-nav-more').then(on => { S.navMore = on; if (S.user || S.seeded) render(); }).catch(() => {});
flag('panel-ux').then(on => { S.panelUx = on; if (S.user || S.seeded) render(); else syncTopbarTools(); }).catch(() => {});

function abrirMas(open) {
  const sheet = $('#nav-mas');
  if (!sheet) return;
  if (open) { sheet.showModal?.() ?? sheet.setAttribute('open', ''); } else sheet.close?.();
}

function renderNav(now) {
  // A redraw while the sheet is open would close it under the finger
  if ($('#nav-mas')?.open) return;
  const actual = seccionDe(S.ruta);
  // Un punto verde en Ahora cuando hay algo en juego: se ve desde cualquier sección
  const algo = liveLocal(S.days, now).length > 0 || copasEnCurso(S.torneos, now).some(c => c.jugando.length) || salasVivas(now).propias.some(r => r.active);
  // The bottom bar's real height, so the page leaves that much room below its last line
  const nav = $('#nav');
  if (!nav.dataset.sized && typeof ResizeObserver === 'function') {
    nav.dataset.sized = '1';
    new ResizeObserver(() => document.documentElement.style.setProperty('--nav-h', `${nav.offsetHeight}px`)).observe(nav);
  }
  const tab = (sec, extra = {}) => {
    const [ico, nombre] = SECCION[sec] || ['·', sec];
    return enlace(sec, [], { 'aria-current': sec === actual ? 'page' : null, ...extra },
      el('span', { class: 'ico', 'aria-hidden': 'true' }, ico), el('span', { class: 'nombre' }, nombre),
      sec === 'resumen' && algo ? el('span', { class: 'vivo', title: 'Something is in play' }) : null);
  };
  const labs = (extra = {}) => el('a', { href: '../labs/', ...extra },
    el('span', { class: 'ico', 'aria-hidden': 'true' }, '🧪'), el('span', { class: 'nombre' }, 'Labs'),
    S.flags ? el('span', { class: 'campanas-tab-hoy', title: 'Lab flags live for everyone; switch them on their /labs/ cards' }, ` ${Object.keys(FLAGS).filter(id => flagState(S.flags, id) === 'all').length}/${Object.keys(FLAGS).length} 🚀`) : null);
  const useMore = Boolean(S.navMore || S.panelUx);
  nav.classList.toggle('nav--mas', useMore);
  nav.classList.toggle('nav--ux', Boolean(S.panelUx));
  if (!useMore) { nav.replaceChildren(...SECCIONES.map(sec => tab(sec)), labs()); return; }
  // ☰ More stands for the section it holds when that one is open
  const tabs = S.panelUx ? MOBILE_TABS : NAV_TABS;
  const groups = S.panelUx ? MOBILE_MORE_GROUPS : NAV_GROUPS;
  const enMas = !tabs.includes(actual);
  const [icoMas, nombreMas] = enMas && SECCION[actual] ? SECCION[actual] : ['☰', 'More'];
  const sheet = el('dialog', { class: 'nav-mas', id: 'nav-mas', 'aria-label': 'More sections', onClick: ev => { if (ev.target === ev.currentTarget || ev.target.closest('a')) abrirMas(false); } },
    el('div', { class: 'nav-mas-hoja' },
      ...groups.map(([titulo, secs]) => el('section', {}, el('h3', {}, titulo),
        el('div', { class: 'nav-mas-lista' }, ...secs.map(sec => (sec === 'labs' ? labs() : tab(sec)))))),
      el('button', { class: 'btn', type: 'button', onClick: () => abrirMas(false) }, 'Close')));
  const moreBtn = el('button', { class: 'nav-mas-btn', type: 'button', 'aria-haspopup': 'dialog', 'aria-current': enMas ? 'page' : null, onClick: () => abrirMas(true) },
    el('span', { class: 'ico', 'aria-hidden': 'true' }, icoMas), el('span', { class: 'nombre' }, enMas ? nombreMas : 'More'));
  if (S.panelUx) {
    // Desktop gets grouped scrollable sections; mobile keeps the 5-slot bottom bar + grouped More sheet
    const deskGroups = DESKTOP_GROUPS.map(([titulo, secs]) => el('div', { class: 'nav-group' },
      el('span', { class: 'nav-group-title' }, titulo),
      ...secs.map(sec => (sec === 'labs' ? labs({ class: 'nav-extra' }) : tab(sec, tabs.includes(sec) ? {} : { class: 'nav-extra' })))));
    nav.replaceChildren(...deskGroups, moreBtn, sheet);
    return;
  }
  nav.replaceChildren(
    ...SECCIONES.map(sec => tab(sec, tabs.includes(sec) ? {} : { class: 'nav-extra' })), labs({ class: 'nav-extra' }),
    moreBtn,
    sheet);
}

/** Syncs topbar tools (Quick jump, compact Excluded pill, body class) with `panel-ux` state. */
function syncTopbarTools() {
  const on = Boolean(S.panelUx);
  const active = Boolean(S.user || S.seeded);
  document.body.classList.toggle('panel-ux', on);
  const jumpBtn = $('#panel-jump-btn');
  if (jumpBtn) jumpBtn.hidden = !(on && active);
  const pill = $('#no-contar-pill');
  const label = $('#no-contar-label');
  if (label) label.hidden = on;
  if (pill) {
    pill.hidden = !(on && active);
    const ignored = notCounted();
    pill.setAttribute('aria-pressed', String(ignored));
    pill.replaceChildren(
      el('span', { 'aria-hidden': 'true' }, ignored ? '🙈' : '👁'),
      el('span', { class: 'excluir-txt' }, ignored ? ' Excluded' : ' Counting'),
    );
  }
  syncRefreshPill();
}

function syncRefreshPill() {
  const btn = $('#panel-refresh');
  if (btn) btn.hidden = !(S.panelUx && S.pendingUpdate);
}

/** Live background update (30 s tick or Firebase push): deferred when reading analytical views or selecting text. */
function renderLive() {
  if (!S.panelUx) { render(); return; }
  const sel = globalThis.getSelection?.();
  const hasSelection = Boolean(sel && !sel.isCollapsed && sel.toString().trim());
  const dialogOpen = Boolean($('#nav-mas')?.open || $('#panel-jump')?.open);
  const inputFocused = Boolean(document.activeElement?.closest?.('#vista input, #vista textarea, #panel-jump input'));
  if (shouldDeferRender({ sec: S.ruta.sec, source: 'live', hasSelection, dialogOpen, inputFocused, loaded: S.daysLoaded })) {
    S.pendingUpdate = true;
    syncRefreshPill();
    return;
  }
  render();
}

/** A redraw within the second, not one per message: a live room sends many (D-473). */
function renderSoon() {
  if (S.renderTimer) return;
  S.renderTimer = setTimeout(() => { S.renderTimer = null; renderLive(); }, 1000);
}

/**
 * A cup the period's query did not bring (it ended before it), read once by its code or its own
 * link (D-473). Resolves to its code, or null if there is none.
 */
async function copaSuelta(q) {
  const t = String(q || '').trim().replace(/^\//, '');
  try {
    if (/^[A-Za-z]{5}$/.test(t)) {
      const code = t.toUpperCase();
      const x = (await get(ref(db, `torneos/${code}`))).val();
      if (x) {
        S.torneosSueltos[code] = x; S.torneos = { ...S.torneos, [code]: x };
        return code;
      }
    }
    const found = (await get(query(ref(db, 'torneos'), orderByChild('meta/alias'), equalTo(t.toLowerCase())))).val() || {};
    Object.assign(S.torneosSueltos, found); S.torneos = { ...S.torneos, ...found };
    return Object.keys(found)[0] || null;
  } catch (_) { return null; }
}

function render() {
  const now = Date.now();
  S.pendingUpdate = false;
  syncTopbarTools();
  // A date being picked is not redrawn under the finger: it saves on change, and that redraws
  if ((S.ruta.sec === 'campanas' || S.ruta.sec === 'llaves') && document.activeElement?.closest?.('#vista input')) return;
  MARCAS = versiones(S.days);
  const { sec, args } = S.ruta;
  // Hide Range on views that ignore it: under panel-ux, Feedback, Lab keys and Now join WBR and Games
  const hideRange = S.panelUx ? RANGE_HIDDEN.has(sec) : (sec === 'wbr' || sec === 'reporte');
  const rangoLabel = $('#range')?.closest('label'); if (rangoLabel) rangoLabel.hidden = hideRange;
  // "Today" is the Pacific date (D-561): say how much of it has gone by (only when Range applies)
  $('#range-note').textContent = !hideRange && S.range === 'today' ? hoyUtcLabel(now) : '';
  let nodos;
  if (sec === 'torneo' && args[0]) nodos = vistaFichaCopa(args[0].toUpperCase(), now);
  else if (sec === 'torneo') nodos = vistaCopa(now);
  else if (sec === 'juego') nodos = vistaFichaJuego(args[0]);
  else if (sec === 'sala') nodos = vistaSala(args[0].toUpperCase(), args[1], now);
  else if (sec === 'grupo') nodos = vistaGrupo(now);
  else if (sec === 'individuales') nodos = vistaIndividuales(now);
  else if (sec === 'unoaldia') nodos = vistaUnoAlDia(now);
  else if (sec === 'usuarios') nodos = vistaUsuarios(now);
  else if (sec === 'ahora') nodos = vistaAhora(now);
  else if (sec === 'trafico') nodos = vistaTrafico(now);
  else if (sec === 'salud') nodos = vistaSalud(now);
  else if (sec === 'pantallas') nodos = vistaPantallas(now);
  else if (sec === 'perfil') nodos = vistaPerfil(now);
  else if (sec === 'wbr') nodos = vistaWbr(now);
  else if (sec === 'reporte') nodos = vistaReporte(now);
  else if (sec === 'timeline') nodos = vistaTimeline(now);
  else if (sec === 'feedback') nodos = vistaFeedback(now);
  else if (sec === 'campanas') nodos = vistaCampanas(now);
  else if (sec === 'llaves') nodos = vistaLlaves(now);
  else nodos = vistaResumen(now);
  pintarVista(nodos.flat().filter(Boolean));
  if (S.fbSearchPos && sec === 'feedback') {
    const inp = $('#fb-search');
    if (inp) { inp.focus(); try { inp.setSelectionRange(S.fbSearchPos[0], S.fbSearchPos[1]); } catch (_) {} }
    S.fbSearchPos = null;
  }
  renderNav(now);
  $('#updated').textContent = `Updated ${horaLabel(now)} · ${ZONA_NOMBRE}`;
}

/**
 * Draws the view. An open Quick look 👀 is an iframe, and an iframe taken out of the page reloads:
 * with a redraw every 30 s and on each Firebase update, the splash restarted mid-loop and flashed.
 * So a card whose Quick look is open stays in the page: its other parts are swapped around the
 * preview, and the rest of the view is laid around the card.
 * Under `panel-ux`, horizontal scroll positions of wide tables (`.wbr-scroll`, `.grilla`, `.pant-scroll`)
 * are also preserved across redraws.
 */
function pintarVista(nodos) {
  const vista = $('#vista');
  const SCROLL_SEL = '.wbr-scroll, .grilla, .pant-scroll';
  const savedScroll = S.panelUx ? [...vista.querySelectorAll(SCROLL_SEL)].map(n => n.scrollLeft) : null;
  const restoreScroll = () => {
    if (!savedScroll?.length) return;
    vista.querySelectorAll(SCROLL_SEL).forEach((n, i) => { if (savedScroll[i]) n.scrollLeft = savedScroll[i]; });
  };
  // The preview is the card's `.vistazo` (the frame and its health line); its play state is on the frame
  const VISTA = ':scope > .vistazo', juega = a => a.querySelector(`${VISTA} > .vistazo-marco`)?.dataset.play;
  const viejos = new Map([...vista.querySelectorAll(':scope > article.campana')].filter(a => a.querySelector(VISTA)).map(a => [a.id, a]));
  // A card is kept only if its preview did not change from still to playing
  const quedan = nodos.filter(n => n.id && viejos.has(n.id) && n.querySelector?.(VISTA) && juega(n) === juega(viejos.get(n.id)));
  const enOrden = quedan.map(n => n.id).join() === [...viejos.keys()].filter(id => quedan.some(n => n.id === id)).join();
  if (!quedan.length || !enOrden) { vista.replaceChildren(...nodos); restoreScroll(); return; }
  const fijos = new Set();
  const lista = nodos.map(n => {
    const viejo = quedan.includes(n) ? viejos.get(n.id) : null;
    if (!viejo) return n;
    const marco = viejo.querySelector(VISTA);
    [...viejo.childNodes].forEach(c => { if (c !== marco) c.remove(); });
    const hijos = [...n.childNodes];
    const k = hijos.findIndex(c => c.classList?.contains('vistazo'));
    marco.before(...hijos.slice(0, k));
    marco.after(...hijos.slice(k + 1));
    viejo.className = n.className;
    fijos.add(viejo);
    return viejo;
  });
  [...vista.childNodes].forEach(c => { if (!fijos.has(c)) c.remove(); });
  let antes = null;
  for (const n of lista) {
    if (!fijos.has(n)) { if (antes) antes.after(n); else vista.prepend(n); }
    antes = n;
  }
  restoreScroll();
}

/** La URL cambió (un enlace, Atrás, una dirección pegada): se dibuja esa vista desde arriba. */
function alCambiarRuta() {
  enIngles();
  const antes = S.ruta;
  S.ruta = leerRuta(location.hash);
  if (S.ruta.r && S.ruta.r !== S.range && RANGOS.some(r => r.id === S.ruta.r)) cambiarRango(S.ruta.r, false);
  if (!S.ruta.r && S.range !== RANGO_POR_DEFECTO && antes.r) cambiarRango(RANGO_POR_DEFECTO, false);
  if ((S.ruta.e || ENV_DEFECTO) !== S.env) cambiarEntorno(S.ruta.e || ENV_DEFECTO, false);
  const otra = antes.sec !== S.ruta.sec || antes.args.join('/') !== S.ruta.args.join('/');
  // A WBR week further back than what is downloaded asks for it (D-80)
  if (S.ruta.sec === 'wbr' && S.user && S.desdeDia !== null && trendStart(weekOf(S.ruta.args[0])) - 1 < S.desdeDia) { S.daysLoaded = false; listen(); }
  if (S.ruta.sec === 'reporte' && S.user && S.desdeDia !== null && reportStart(weekOf(S.ruta.args[0])) - 1 < S.desdeDia) { S.daysLoaded = false; listen(); }
  // 🎖️ Profile compares with the weeks before its launch (D-615)
  if (S.ruta.sec === 'perfil' && S.user && S.desdeDia !== null && LAUNCH_DAY - PERFIL_ANTES - 1 < S.desdeDia) { S.daysLoaded = false; listen(); }
  if (otra) {
    S.logPage = 1; S.sinRedTodas = false; S.erroresTodos = false; S.tlPeriod = null; S.tlAll = false;
    if (S.ruta.args[0] !== antes.args[0]) S.fichaTab = 'tabla';
    // A deep link into 📣 Campaigns (the owner's release notifications, D-504): `#/campaigns/<tab>/<id>`
    // opens that tab, unfolds that campaign and brings it into view
    if (S.ruta.sec === 'campanas') {
      const [tab, id] = S.ruta.args;
      if (['splash', 'features', 'skins'].includes(tab)) S.campTab = tab;
      S.campFoco = id || null;
      if (id) S.campOpen.add(id);
    }
  }
  render();
  const foco = otra && S.campFoco ? document.getElementById(`campana-${S.campFoco}`) : null;
  if (foco) foco.scrollIntoView({ block: 'center' });
  else if (otra) window.scrollTo(0, 0);
}

/** Una dirección de antes (`#/torneo/OFICI`) queda escrita en inglés, sin sumar un paso (C-18, D-266). */
function enIngles() {
  const nueva = rutaEnIngles(location.hash);
  if (nueva && nueva !== location.hash) try { history.replaceState(history.state, '', nueva); } catch (_) { /* queda como venía */ }
}
enIngles();

/** Deja la URL al día con el rango y el entorno, sin sumar un paso al historial. */
function anotarEnUrl() {
  try { history.replaceState(null, '', ir(S.ruta.sec, S.ruta.args)); } catch (_) { /* sin historia: igual se cambia */ }
  S.ruta = leerRuta(location.hash);
}

/** Cambia el rango: si llega más atrás de lo que está bajado, se pide de nuevo desde ahí (D-80). */
function cambiarRango(id, anotar = true) {
  S.range = id;
  S.logPage = 1;
  $('#range').value = id;
  if (S.user && S.desdeDia !== null && rangoAnterior(rangeOf(id)).from - 1 < S.desdeDia) { S.daysLoaded = false; listen(); }
  if (anotar) { anotarEnUrl(); render(); }
}

function cambiarEntorno(env, anotar = true) {
  S.env = env; S.days = {}; S.daysLoaded = false; S.logPage = 1; S.desdeDia = null;
  $('#env').value = env;
  if (S.user) listen();
  if (anotar) { anotarEnUrl(); render(); }
}

/**
 * El selector de entornos y de rangos se arman con lo que dice el código, no con lo que
 * alguien escribió en el HTML: un entorno nuevo aparece en el panel el mismo día que empieza a
 * mandar señales (C-16).
 */
function renderControls() {
  $('#env').replaceChildren(...ENV_OPCIONES.map(e => el('option', { value: e, selected: e === S.env ? '' : null }, envLabel(e))));
  $('#range').replaceChildren(...RANGOS.map(r => el('option', { value: r.id, selected: r.id === S.range ? '' : null }, r.etiqueta)));
}
renderControls();
render();

$('#btn-login').addEventListener('click', login);
window.addEventListener('hashchange', alCambiarRuta);
$('#env').addEventListener('change', e => cambiarEntorno(e.target.value));
$('#range').addEventListener('change', e => cambiarRango(e.target.value));

// "Don't count this browser": its live play goes to `owner`, not to Live (D-471).
{
  const box = $('#no-contar');
  box.checked = notCounted();
  box.addEventListener('change', () => { setNotCounted(box.checked); syncTopbarTools(); });
  $('#no-contar-pill')?.addEventListener('click', () => {
    const next = !notCounted();
    setNotCounted(next);
    box.checked = next;
    syncTopbarTools();
  });
}

// 🔄 Deferred live-update refresh pill (panel-ux)
$('#panel-refresh')?.addEventListener('click', () => render());

// ⌘K / 🔍 Quick Jump dialog (panel-ux), mounted once on body so redraws never disturb it
let jumpDialog = null;
function ensureJumpDialog() {
  if (jumpDialog) return jumpDialog;
  let active = 0;
  let items = [];
  const input = el('input', { type: 'search', class: 'jump-input', placeholder: 'Jump to section, game, cup or room code…', 'aria-label': 'Quick jump', autocomplete: 'off' });
  const status = el('p', { class: 'muted small jump-msg', role: 'status', hidden: true });
  const list = el('div', { class: 'jump-list', role: 'listbox', 'aria-label': 'Jump results' });
  const close = () => { dlg.close?.(); dlg.removeAttribute('open'); };
  const pick = async item => {
    if (!item) return;
    if (item.lookupCup) {
      status.hidden = false; status.textContent = `Looking up ${item.lookupCup}…`;
      const code = await copaSuelta(item.lookupCup);
      if (!code) { status.textContent = `No cup found for "${item.lookupCup}".`; return; }
      close();
      location.hash = ir('torneo', [code]);
      return;
    }
    close();
    if (item.href) { location.href = item.href; return; }
    location.hash = ir(item.sec, item.args || []);
  };
  const buildData = () => {
    const groupOf = sec => DESKTOP_GROUPS.find(([, secs]) => secs.includes(sec))?.[0] || '';
    const sections = [
      ...SECCIONES.map(id => ({ id, icon: SECCION[id]?.[0] || '·', label: SECCION[id]?.[1] || id, group: groupOf(id) })),
      { id: 'labs', icon: '🧪', label: 'Labs', group: 'Controls', href: '../labs/' },
    ];
    const games = ALL_GAMES.filter(g => !g.torneo).map(g => ({
      id: g.id, slug: g.slug || g.path?.replace(/\/$/, '') || g.id, emoji: g.emoji || '🎮',
      label: g.name?.[PANEL_LANG] || g.name?.es || g.id, es: g.name?.es || '',
    }));
    const cups = Object.entries(S.torneos || {}).map(([code, c]) => ({ code, name: c?.meta?.name || code, alias: c?.meta?.alias || '' }));
    const rooms = Object.entries(S.rooms || {}).map(([code, r]) => ({
      code, game: r?.game || '', gameLabel: r?.game ? gameLabel(r.game) : '',
      players: Object.values(r?.players || {}).map(p => p?.name).filter(Boolean),
    }));
    return { sections, games, cups, rooms };
  };
  const draw = () => {
    status.hidden = true;
    items = jumpResults(input.value, buildData());
    if (active >= items.length) active = 0;
    list.replaceChildren(...(items.length
      ? items.map((it, i) => el('button', {
        type: 'button', role: 'option', class: `jump-item${i === active ? ' on' : ''}`, 'aria-selected': String(i === active),
        onMouseenter: () => { active = i; list.querySelectorAll('.jump-item').forEach((b, k) => { b.classList.toggle('on', k === active); b.setAttribute('aria-selected', String(k === active)); }); },
        onClick: () => pick(it),
      }, el('span', { class: 'jump-ico', 'aria-hidden': 'true' }, it.icon),
      el('span', { class: 'jump-main' }, el('strong', {}, it.title), el('small', {}, it.sub))))
      : [el('p', { class: 'empty jump-empty' }, 'No matches.')]));
  };
  input.addEventListener('input', () => { active = 0; draw(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { active = (active + 1) % items.length; draw(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { active = (active - 1 + items.length) % items.length; draw(); } }
    else if (e.key === 'Enter') { e.preventDefault(); pick(items[active]); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  const dlg = el('dialog', { class: 'panel-jump', id: 'panel-jump', 'aria-label': 'Quick jump', onClick: ev => { if (ev.target === dlg) close(); } },
    el('div', { class: 'jump-box' },
      el('div', { class: 'jump-head' }, input, el('button', { type: 'button', class: 'icono-btn', 'aria-label': 'Close', onClick: close }, '✕')),
      status, list));
  document.body.append(dlg);
  jumpDialog = {
    open() {
      input.value = ''; active = 0; draw();
      dlg.showModal?.() ?? dlg.setAttribute('open', '');
      input.focus();
    },
    close,
  };
  return jumpDialog;
}
$('#panel-jump-btn')?.addEventListener('click', () => { if (S.panelUx) ensureJumpDialog().open(); });
window.addEventListener('keydown', e => {
  if (!S.panelUx || (!S.user && !S.seeded)) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ensureJumpDialog().open(); }
});

// Gancho de solo lectura para pruebas (C-14): permite dibujar con datos sembrados sin entrar.
// `vista` es una ruta (`/torneo/OFICI`) o, como antes, el nombre de una vista (`torneo`).
window.__panel = {
  get state() { return S; },
  tick() { renderLive(); },
  seed({ rooms = {}, days = {}, torneos = {}, push = null, uad = null, feedback = {}, feedbackEstado = {}, splash = null, controls = {}, flags = {}, flagsReady = {}, campTab = null, daysLoaded = true, perfilUso = {}, jugadores = {}, vista }) {
    stopListening();
    S.seeded = true;
    // 🎖️ Profile (D-615): the named use and the players created, with their names
    S.perfilUso = perfilUso; S.perfilJugadores = jugadores;
    S.perfilNombres = Object.fromEntries(Object.entries(jugadores).filter(([, p]) => p?.n).map(([jid, p]) => [jid, p.n]));
    S.feedback = feedback;
    S.fbTodo = feedback; S.fbEstado = feedbackEstado;
    S.splash = splash;
    S.controls = controls;
    S.flags = flags;
    S.flagsReady = flagsReady;
    if (campTab) S.campTab = campTab;
    S.rooms = rooms; S.days = days; S.daysLoaded = daysLoaded; S.torneos = torneos; S.torneosLoaded = true; S.push = push;
    if (uad) S.uad = { historia: {}, invitados: {}, rachas: {}, ...uad };
    S.desdeDia = rangoAnterior(rangeOf(S.range)).from;
    showScreen('screen-panel');
    if (vista) {
      const hash = `#${vista}`;
      if (location.hash !== hash) { location.hash = hash; return; }  // `hashchange` dibuja
    }
    alCambiarRuta();
  },
};
