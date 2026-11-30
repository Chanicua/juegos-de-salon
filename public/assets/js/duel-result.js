/**
 * The «your duel ended» pop-up of Duels (lab flag rivals, the owner, 2026-11-30): a duel that ended
 * while I was away (my rival played its last round, or its three days ran out) is announced the next
 * time I open the home page, once per duel, as a card over the page (not full screen): ✕, a tap outside,
 * Esc or «Seguir» close it. One duel: the end-of-duel look (GANASTE / PERDISTE / EMPATE, both players,
 * the score). Several: their tally, then one row each with its rematch. The profile's «Avisos de duelos»
 * switch turns it off too; a duel whose page I opened after it ended counts as seen.
 */
import { estado } from './duels.js';
import { alertsOn } from './duel-challenge.js';

const SEEN = 'juegos-de-salon:duels-results-seen';
const ROOT = new URL('../../', import.meta.url);
/** How far back an ended duel is still news: older ones (before this pop-up existed, say) are never announced. */
export const WINDOW = 7 * 86400000;
const MAX_ROWS = 4;

const readSeen = store => { try { const v = JSON.parse(store.getItem(SEEN) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
const lastAt = rs => Math.max(0, ...Object.values(rs || {}).map(r => r?.at || 0));

/** When duel d ended, from `me`'s side, and whether I saw it end (I played its last round). Pure. */
export function ending(d, me, t = Date.now()) {
  const e = estado(d, me, t);
  if (!e.termino) return null;
  const mine = lastAt(d.r?.[me]), theirs = lastAt(d.r?.[e.rival]);
  // Ended by its rounds (all played, or best-of decided before its clock): at the last result, which I saw
  // if it was mine. Ended by its clock: at the three days, which nobody watches happen.
  const last = Math.max(mine, theirs);
  const byRounds = last > 0 && last < e.vence && estado(d, me, last).termino;
  const at = byRounds ? last : e.vence;
  const sawIt = byRounds && mine > 0 && mine >= theirs;
  return { e, at, sawIt };
}

/** The ended duels to announce, newest first: ended while I was away, within WINDOW, not seen on this phone. Pure. */
export function dueResults(lista = [], me, seen = {}, t = Date.now()) {
  return lista
    .filter(d => d && d.id && (d.a === me || d.b === me) && !seen[d.id] && !String(d.id).startsWith('demo'))
    .map(d => ({ d, x: ending(d, me, t) }))
    .filter(({ x }) => x && !x.sawIt && t - x.at <= WINDOW)
    .sort((p, q) => q.x.at - p.x.at)
    .map(({ d, x }) => ({ d, e: x.e, at: x.at }));
}

/** Marks duels as seen on this phone (shown here, or their page opened after they ended). */
export function markSeen(ids, store = globalThis.localStorage) {
  const seen = readSeen(store);
  for (const id of ids) seen[id] = Date.now();
  try { store.setItem(SEEN, JSON.stringify(seen)); } catch (_) { /* shown once more next time */ }
}

const kind = e => (e.gano === 1 ? 'w' : e.gano === -1 ? 'l' : 't');
const fmt = (s, v = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => (v[k] !== undefined ? v[k] : `{${k}}`));

/**
 * Draws the pop-up for `items` (dueResults' rows; me: { jid, n }); `T` the duels' texts, `info(d)` a
 * duel's line (game and format), `ago(at)` how long ago, `rematch(d, e)` opens a rematch, `href(d)` the
 * duel's page, `all` the duels page. Returns the layer.
 */
export function showResults(items, me, { T, info = () => '', ago = () => '', rematch = () => {}, href = () => '#', all = '#' } = {}) {
  if (!document.getElementById('duel-result-css')) document.head.append(Object.assign(document.createElement('link'), { id: 'duel-result-css', rel: 'stylesheet', href: new URL('assets/css/duel-result.css', ROOT).href }));
  const mk = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const ini = s => (String(s || '?').trim()[0] || '?').toUpperCase();
  const WORD = { w: T.won, l: T.lost, t: T.draw }, ICON = { w: '🏆', l: '💔', t: '🤝' };
  const layer = mk('div', 'dr-capa');
  const card = mk('div', 'dr-card');
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
  const x = mk('button', 'dr-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', T.resultClose);
  const close = () => { layer.remove(); document.removeEventListener('keydown', esc); };
  const esc = ev => { if (ev.key === 'Escape') close(); };
  x.addEventListener('click', close);
  layer.addEventListener('click', ev => { if (ev.target === layer) close(); });
  document.addEventListener('keydown', esc);
  const btn = (cls, text, on) => { const b = mk('button', cls, text); b.type = 'button'; b.addEventListener('click', on); return b; };
  const seguir = btn('dr-seguir', T.resultContinue, close);

  if (items.length === 1) {
    const { d, e, at } = items[0], k = kind(e);
    card.classList.add(`fin-${k}`);
    card.setAttribute('aria-label', `${WORD[k]} · ${e.rivalN}`);
    const yoN = (d.a === me.jid ? d.an : d.bn) || T.you;
    const side = (n, win) => { const p = mk('div', `dr-lado${win ? ' gana' : ''}`); p.append(mk('div', 'dr-av', ini(n)), mk('b', '', n)); return p; };
    const sc = mk('div', 'dr-sc'); sc.append(mk('b', 'dr-marcador', `${e.puntos[0]}–${e.puntos[1]}`));
    const vs = mk('div', 'dr-vs'); vs.append(side(yoN, k === 'w'), sc, side(e.rivalN, k === 'l'));
    const icon = mk('div', 'dr-icono', ICON[k]); icon.setAttribute('aria-hidden', 'true');
    const go = btn('btn btn--yellow dr-revancha', T.rematch, () => { close(); rematch(d, e); });
    card.append(x, mk('span', 'dr-chip', T.resultKicker), icon, mk('p', 'dr-titulo display display--lg', WORD[k]), mk('p', 'dr-sub', T.resultAway), vs,
      mk('p', 'dr-info', [info(d), ago(at)].filter(Boolean).join(' · ')), go, seguir);
  } else {
    const n = items.length, w = items.filter(i => i.e.gano === 1).length, l = items.filter(i => i.e.gano === -1).length, t = n - w - l;
    card.classList.add(`fin-${w > l ? 'w' : w < l ? 'l' : 't'}`, 'dr-varios');
    card.setAttribute('aria-label', fmt(T.resultManyKicker, { n }));
    const tally = [fmt(w === 1 ? T.resultWonOne : T.resultWonMany, { n: w }), fmt(l === 1 ? T.resultLostOne : T.resultLostMany, { n: l }), t ? fmt(t === 1 ? T.resultTieOne : T.resultTieMany, { n: t }) : null].filter(Boolean).join(' · ');
    const list = mk('ul', 'dr-lista');
    for (const { d, e, at } of items.slice(0, MAX_ROWS)) {
      const k = kind(e);
      const li = mk('li', `dr-fila ${k}`);
      const txt = mk('a', 'dr-fila-txt'); txt.href = href(d);
      txt.append(mk('span', `dr-fila-fin ${k}`, `${ICON[k]}\u00a0${WORD[k]}`), mk('b', 'dr-fila-r', e.rivalN), mk('small', '', [info(d), ago(at)].filter(Boolean).join(' · ')));
      const re = btn('dr-fila-revancha', '⚔️', () => { close(); rematch(d, e); });
      re.setAttribute('aria-label', fmt(T.rematchWith, { n: e.rivalN, g: info(d) }));
      li.append(mk('div', 'dr-av dr-av--sm', ini(e.rivalN)), txt, mk('b', 'dr-fila-sc', `${e.puntos[0]}–${e.puntos[1]}`), re);
      list.append(li);
    }
    const todos = mk('a', 'btn btn--yellow dr-todos', T.resultSeeAll); todos.href = all;
    card.append(x, mk('span', 'dr-chip', fmt(T.resultManyKicker, { n })), mk('p', 'dr-titulo dr-titulo--sm display display--md', tally), mk('p', 'dr-sub', T.resultAwayMany), list,
      ...(n > MAX_ROWS ? [mk('p', 'dr-info', fmt(T.resultMore, { n: n - MAX_ROWS }))] : []), todos, seguir);
  }
  layer.append(card);
  document.body.append(layer);
  setTimeout(() => seguir.focus({ preventScroll: true }), 300);
  return layer;
}

/** Shows the ended duels not yet announced, if alerts are on and no other duel screen is up; returns them or null. */
export function maybeResults(lista, me, opts = {}, store = globalThis.localStorage, t = Date.now()) {
  if (!me?.jid || !alertsOn(store) || document.querySelector('.dc-capa, .dr-capa')) return null;
  const items = dueResults(lista, me.jid, readSeen(store), t);
  if (!items.length) return null;
  markSeen(items.map(i => i.d.id), store);
  showResults(items, me, opts);
  return items;
}
