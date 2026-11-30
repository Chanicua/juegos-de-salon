/**
 * The home page's third card, ⚔️ Duels (lab flag rivals, lab: #seccion-rivals), after La Copa and
 * One a Day: the row of two becomes a row that slides, with this card peeking from the right edge.
 * Its badge counts the open duels, «1 VS 1» with none (the owner, 2026-11-22); its button is La
 * Copa's. It opens /duels/.
 */
import { el } from './ui.js';
import { jugador, leerYo } from './jugador.js';
import { estado } from './duels.js';
import { TEXTS } from './duels-texts.js';

/** How long ago `at` was, in the duels' words: «hace 2 h», «ayer». */
export function ago(T, at, t = Date.now()) {
  const m = Math.max(1, Math.round((t - at) / 60000));
  if (m < 60) return T.agoMin.replace('{n}', m);
  const h = Math.round(m / 60);
  if (h < 24) return T.agoHours.replace('{n}', h);
  const d = Math.floor(h / 24);
  return d === 1 ? T.agoYesterday : T.agoDays.replace('{n}', d);
}

export function cardDuelos(fila, { lang = 'es', tap = () => {} } = {}) {
  const T = TEXTS[lang] || TEXTS.es;
  const insignia = el('span', { class: 'duelos-mes' }, T.badgeNone);
  const card = el('a', { class: 'game-card torneo alta duelos-card', href: 'duels/', 'data-duels': '', onClick: tap },
    insignia,
    el('div', { class: 'emoji' }, el('span', { 'aria-hidden': 'true' }, '⚔️')),
    el('div', { class: 'texto' }, el('h2', {}, el('span', {}, T.cardTitle)), el('div', { class: 'tag' }, T.cardTag)),
    el('div', { class: 'meta' }, el('span', { class: 'copa-hoy-chip jugar' }, T.cardPlay)));
  fila.classList.add('con-duelos');
  fila.append(card);
  const yo = leerYo();
  if (yo) {
    jugador().then(J => J.duelos()).then(D => D.mios()).then(lista => {
      const n = lista.filter(d => !estado(d, yo.jid).termino).length;
      if (n) insignia.textContent = n === 1 ? T.badgeOne : T.badgeMany.replace('{n}', n);
      // ⚔️ A new duel someone else started: the «you've been challenged» screen, once per duel
      // 🏆 Otherwise a duel that ended while I was away: the «your duel ended» pop-up, once per duel
      Promise.all([import('./duel-challenge.js'), import('./duel-result.js'), import('./duels-ui.js')]).then(([m, r, u]) => {
        if (m.maybeChallenge(lista, yo, d => ({ T, info: u.titulo(d), href: u.hrefRonda(d, 0) }))) return;
        u.cargarCss();
        r.maybeResults(lista, yo, {
          T, info: u.titulo, ago: at => ago(T, at), href: u.hrefDuelo, all: u.hrefDuelos(),
          rematch: (d, e) => u.abrirNuevo({ lista, rival: { jid: e.rival, n: e.rivalN }, juego: u.duelGame(d.g) ? d.g : null, formato: d.f }),
        });
      }).catch(() => {});
    }).catch(() => {});
  }
  return card;
}
