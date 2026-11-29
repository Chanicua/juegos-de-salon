/**
 * The end of a duel round (lab flag rivals, the owner, 2026-11-29): over the game's result screen, a screen
 * that says how the round went, in the duel page's own pieces (its card and «Round by round», duels-ui.js).
 * A round of a duel still going: «¡GANASTE!» / «PERDISTE» (best of N), «¡VAS GANANDO!» / «VAS PERDIENDO»
 * (most points), or «¡RONDA LISTA!» while the rival has not played it. The duel's last round: a celebration
 * (🏆, rays and confetti) or 💀, with the card and no rounds. The main button plays the next round, or ⚔️ Rematch
 * once it is over; «Back to your duels» is the secondary one. With reduced motion it shows without moving.
 */
import { el } from './ui.js';
import { gameIcon } from './game-icon.js';
import { endKind, roundGame } from './duels.js';
import { T, fmt, titulo, hrefRonda, hrefDuelos, abrirNuevo, cargarCss, duelGame } from './duels-ui.js';
import { confettiBurst } from './achievement-window.js';

const ROOT = new URL('../../', import.meta.url);
const num = n => new Intl.NumberFormat(document.documentElement.lang || 'es', { useGrouping: 'always' }).format(n);
const ini = s => (String(s || '?').trim()[0] || '?').toUpperCase();
const mmss = ms => { const s = Math.round((ms || 0) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const TITLES = { won: 'endWon', lost: 'endLost', ahead: 'endAhead', behind: 'endBehind', ready: 'endReady', duelWon: 'endDuelWon', duelLost: 'endDuelLost' };
const TONE = { won: 'win', ahead: 'win', duelWon: 'win', lost: 'lose', behind: 'lose', duelLost: 'lose', ready: 'ready' };

/** The duel's card: the two faces, the score (or each one's total in most points) and, by the format, the dots or a line. */
function card(d, me, { e, pts, kind }) {
  const yoN = (d.a === me ? d.an : d.bn) || T.you, fin = kind === 'duelWon' ? 'w' : kind === 'duelLost' ? 'l' : null;
  const lado = (n, cls, corona, gris, total, tiempo) => el('div', { class: `dl-lado de-lado ${cls}${gris ? ' gris' : ''}` },
    el('div', { class: `dl-cara dl-cara--xl ${cls}${gris ? ' pierde' : ''}` }, ini(n)),
    corona ? el('span', { class: 'dl-corona de-corona', 'aria-hidden': 'true' }, '👑') : null,
    el('b', {}, n),
    total != null ? el('span', { class: `de-total ${cls}` }, num(total), tiempo ? el('small', {}, `⏱ ${tiempo}`) : null) : null);
  const tiedPts = pts && e.puntos[0] === e.puntos[1];
  const ms = a => a.reduce((x, r) => x + (r && !r.dejada ? r.ms : 0), 0);
  const quedan = e.n - e.mias.filter(Boolean).length;
  let linea = null;
  if (pts) {
    const dif = Math.abs(e.puntos[0] - e.puntos[1]);
    linea = fin
      ? (tiedPts ? fmt(T.endTieTime, { t: `${Math.round(Math.abs(ms(e.mias) - ms(e.suyas)) / 1000)} s` }) : fmt(T.endBy, { p: num(dif) }))
      : kind === 'ready' ? null
        : e.puntos[0] >= e.puntos[1] ? fmt(T.endAheadBy, { p: num(dif) })
          : fmt(quedan === 1 ? T.endBehindBy1 : T.endBehindBy, { p: num(dif), n: quedan });
  }
  const mid = pts ? el('span', { class: 'de-vs', 'aria-hidden': 'true' }, 'VS')
    : el('div', { class: 'dl-hero-sc' }, el('b', { class: 'dl-marcador dl-marcador--xl' }, `${e.puntos[0]}–${e.puntos[1]}`));
  return el('section', { class: `panel dl-hero de-card${fin ? ` fin-${fin}` : ' turno'}` },
    el('div', { class: 'dl-hero-top' }, el('span', { class: 'dl-chip' }, titulo(d))),
    el('div', { class: 'dl-hero-vs' },
      lado(yoN, 'yo', fin === 'w', fin === 'l', pts ? e.puntos[0] : null, tiedPts && fin ? mmss(ms(e.mias)) : null),
      mid,
      lado(e.rivalN, 'el', fin === 'l', fin === 'w', pts ? e.puntos[1] : null, tiedPts && fin ? mmss(ms(e.suyas)) : null)),
    pts ? null : el('div', { class: `dl-puntos de-puntos${e.n > 5 ? ' muchos' : ''}` }, e.rondas.map(r => el('span', { class: `dl-punto${r ? ` ${r}` : ''}`, 'aria-hidden': 'true' }))),
    linea ? el('p', { class: 'de-linea', html: linea }) : null);
}

/** «Round by round», as on the duel's page, with the round just played marked; in most points no ✓/✗ and the running total. */
function rounds(d, me, i, { e, pts }) {
  let ra = 0, rb = 0;
  const pasos = Array.from({ length: e.n }, (_, k) => {
    const g = duelGame(roundGame(d, k));
    const m = e.mias[k], s = e.suyas[k], r = e.rondas[k];
    if (m) ra += m.s; if (s) rb += s.s;
    const n = (x, cls, run) => el('span', { class: `de-n ${cls}` }, el('b', { class: 'dl-paso-n' }, x), pts && run != null ? el('small', {}, `→ ${num(run)}`) : null);
    let tipo, cuerpo;
    if (m && (s || r)) {
      tipo = pts ? 'hecho p' : `hecho ${r || ''}`;
      cuerpo = el('div', { class: 'dl-paso-sc' }, n(num(m.s), 'a', ra), el('span', { class: 'dl-paso-guion' }, '–'), n(s ? num(s.s) : '0', 'b', rb));
    } else if (m) {
      tipo = 'medio';
      cuerpo = el('div', { class: 'dl-paso-sc' }, n(num(m.s), 'a', ra), el('span', { class: 'dl-paso-guion' }, '–'), el('span', { class: 'de-n' }, el('b', { class: 'dl-paso-n espera' }, '⏳'), el('small', {}, fmt(T.endNotYet, { n: e.rivalN }))));
    } else if (e.termino) { tipo = 'nada'; cuerpo = el('small', {}, T.roundNotNeeded); }
    else if (k === e.turno) { tipo = 'ahora'; cuerpo = el('small', { class: 'de-toca' }, T.endYourTurn); }
    else { tipo = 'futuro'; cuerpo = el('small', {}, `🔒 ${T.roundAhead}`); }
    return el('li', { class: `dl-paso ${tipo}${pts ? ' de-pts' : ''}`, 'data-round': k },
      pts ? null : el('span', { class: 'dl-paso-bola', 'aria-hidden': 'true' }, r === 'w' ? '✓' : r === 'l' ? '✗' : tipo === 'medio' ? '⏳' : String(k + 1)),
      el('div', { class: 'dl-paso-txt' },
        el('span', { class: 'dl-paso-r' }, fmt(T.roundN, { i: k + 1 })),
        el('span', { class: 'dl-paso-g' }, g ? [el('span', { 'aria-hidden': 'true' }, gameIcon(g)), ` ${g.name?.[document.documentElement.lang] || g.name?.es || g.id}`] : roundGame(d, k)),
        k === i ? el('span', { class: 'de-recien' }, T.endJustPlayed) : null),
      cuerpo);
  });
  return el('section', { class: 'panel de-rondas' }, el('p', { class: 'lead' }, T.roundsTitle), el('ol', { class: 'dl-track de-track' }, pasos));
}

/**
 * Draws the screen after round `i` of duel `d` (me: the player's jid), over the page. Returns the layer.
 * `lista`: the player's duels, for ⚔️ Rematch's sheet.
 */
export function showRoundEnd(d, me, i, { lista = [] } = {}) {
  cargarCss();
  if (!document.getElementById('duel-end-css')) document.head.append(Object.assign(document.createElement('link'), { id: 'duel-end-css', rel: 'stylesheet', href: new URL('assets/css/duel-end.css', ROOT).href }));
  const info = endKind(d, me, i);
  const { e, kind, next } = info;
  const final = kind === 'duelWon' || kind === 'duelLost';
  const tap = () => {};
  const main = final
    ? el('button', { type: 'button', class: 'btn btn--yellow', id: 'de-revancha', onClick: () => abrirNuevo({ lista, rival: { jid: e.rival, n: e.rivalN }, juego: duelGame(d.g) ? d.g : null, formato: d.f, alTocar: tap }) }, T.rematch)
    : next >= 0 ? el('a', { class: 'btn btn--yellow', id: 'de-siguiente', href: hrefRonda(d, next) }, fmt(T.playRound, { i: next + 1 })) : null;
  const back = el('a', { class: `btn ${main ? 'btn--ghost' : 'btn--yellow'}`, id: 'de-duelos', href: hrefDuelos() }, T.backDuels);
  const title = el('h2', { class: `de-titulo ${TONE[kind]}`, id: 'de-titulo' }, ...T[TITLES[kind]].split('\n').flatMap((x, k) => (k ? [el('br'), x] : [x])));
  const head = final
    ? [el('div', { class: 'de-rayos', 'aria-hidden': 'true' }), el('div', { class: `de-icono ${kind === 'duelWon' ? 'trofeo' : 'calavera'}`, 'aria-hidden': 'true' }, kind === 'duelWon' ? '🏆' : '💀'), title]
    : [title];
  const confeti = kind === 'duelWon' ? el('canvas', { class: 'de-confeti', 'aria-hidden': 'true' }) : null;
  const layer = el('div', { class: `de-capa ${kind}${final ? ' final' : ''}`, id: 'duel-end', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'de-titulo' },
    confeti,
    el('div', { class: 'de-cuerpo' }, ...head, card(d, me, info), final ? null : rounds(d, me, i, info)),
    el('div', { class: 'de-pie' }, main, back));
  document.body.append(layer);
  document.documentElement.classList.add('de-abierto');
  // The round just played in view, in the middle of its list
  const box = layer.querySelector('.de-track'), recien = layer.querySelector(`.dl-paso[data-round="${i}"]`);
  const centrar = () => { if (!box || !recien) return; const b = box.getBoundingClientRect(), r = recien.getBoundingClientRect(); box.scrollTop += r.top - b.top - (b.height - r.height) / 2; };
  centrar(); requestAnimationFrame(centrar);
  requestAnimationFrame(() => layer.classList.add('de-run'));
  if (confeti) setTimeout(() => { const r = layer.querySelector('.de-icono')?.getBoundingClientRect(); if (r && confeti.isConnected) confettiBurst(confeti, r.left + r.width / 2, r.top + r.height / 2); }, 450);
  setTimeout(() => (main || back).focus({ preventScroll: true }), 1400);
  return layer;
}
