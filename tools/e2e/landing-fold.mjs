/**
 * The start button is above the fold (U-39, D-344): on every game's landing page —the `intro` path
 * of each game in `paths.mjs`— the main action (the start button, or the first mode of the
 * picker in games that open with one) must be seen whole without scrolling, on a small phone
 * (320×568) and a common one (375×667), in every language (German is the longest).
 *
 *   node tools/e2e/landing-fold.mjs [<out folder>] [--only ahorcado,tango] [--part 320|375] [--all]
 *
 * Run by hand (not in CI) with neither --only nor --part, it measures only the covers this branch changed (its
 * files against origin/main, the uncommitted ones too, read as landing-stamp.mjs reads them), in
 * seconds; every cover only with --all, or when a shared page file (public/assets) changed, which
 * reaches them all. The whole run is ~450 checks and some 25 minutes on a laptop: a session ran it
 * whole before every push of a one-game lab change, where `--only drift` took 11 s (2026-11-28).
 *
 * With --part it checks only that phone width: CI runs each size as its own job (ci.mjs PARTS), since
 * the whole script (~8 min) set how long every full run of the check took.
 *
 * It fails (✗) for each landing where the main button ends below the first viewport, and keeps
 * a screenshot of it. It was born from the owner's issue #464: the steps pushed the button down
 * and the player had to scroll to find how to start.
 *
 * A game is also reached from Uno al día (its `?today` link) and from inside a cup (the day's cover,
 * before «Empezar»): those covers are checked too, as `<id> today` and `copa day:<scene>`.
 * Each `?today` cover is opened on a day that game comes out (the page's clock is moved there): a
 * `?today` link sends to the real day's game, so measuring on the real date checked only one game
 * a day, and a cover too tall failed every PR on the day its game came out (Generala, 2026-11-19).
 * Every other landing (/today/ among them) is opened on E2E_DAY, as every page that follows today (D-589).
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { launch, sleep, E2E_DAY } from './cdp.mjs';
import { output } from './output.mjs';
import { LANGS, EN_LABS, LABS_KEY } from '../../public/assets/js/i18n.js';
import { PATHS, routeOf } from './paths.mjs';
import { JUEGOS_DIA, juegoDel, fechaLocal } from '../../public/assets/js/uno-al-dia.js';
import { rutaHoy } from '../../public/assets/js/uno-al-dia-ui.js';
import { coverFiles, record, scopeOf, landings } from './landing-stamp.mjs';
import { execFileSync } from 'node:child_process';

const SITE = process.env.SITE || process.env.SITIO || 'http://localhost:8765';
const OUT = output('/tmp/e2e/landing-fold');
mkdirSync(OUT, { recursive: true });
export const SIZES = [[320, 568], [375, 667]];
const PART = process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : null;
if (PART && !SIZES.some(([w]) => String(w) === PART)) throw new Error(`--part ${PART}: must be ${SIZES.map(([w]) => w).join(' or ')}`);
// Not a game's landing: the owner's panel and the lab's index
const NOT_LANDINGS = new Set(['panel', 'labs']);

const i = process.argv.indexOf('--only');
const only = i < 0 ? [] : process.argv[i + 1].split(',');
// By hand (no --only, no --part, no --all): the covers this branch changed, not every cover
if (!only.length && !PART && !process.argv.includes('--all') && !process.env.CI) {
  const scope = await branchScope();
  if (scope.all) console.log(`A shared page file changed (${scope.all}): measuring every cover (~25 min).`);
  else if (!scope.ids.length) { console.log('No cover changed on this branch: nothing to measure (--all measures every cover, ~25 min).'); process.exit(0); }
  else { only.push(...scope.ids); console.log(`Measuring the covers this branch changed: ${scope.ids.join(', ')} (--all measures every cover, ~25 min).`); }
}

/** The files this branch changed against origin/main, committed or not, and the covers they reach (landing-stamp.mjs `scopeOf`). */
async function branchScope() {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
  try {
    const base = git('merge-base', 'HEAD', 'origin/main')[0];
    return scopeOf([...git('diff', '--name-only', base), ...git('ls-files', '--others', '--exclude-standard')], await landings());
  } catch (e) {
    // No origin/main to compare with: every cover, as before
    return { all: `no origin/main to compare with: ${e.message.split('\n')[0]}`, ids: [] };
  }
}
const games = Object.keys(PATHS).filter(g => PATHS[g].intro && !NOT_LANDINGS.has(g) && (!only.length || only.includes(g)));
/** Each landing to measure: a name, the route it opens and the steps that reach the cover. */
const OPEN_DAY = [`document.querySelector('button[data-dia]').click()`];
// The cup's day cover with each of its shapes: a game with a drawing (Reinas), the final, the wildcard's notice, a day of three
const CUP_DAYS = ['player', 'final', 'last-day', 'last-day-three'];
/** A day, from E2E_DAY on (every page here lives on it, D-589), on which Uno al día deals `id` (noon, local time); null if it no longer comes out. */
const DAY = 86400000;
function dayOf(id) {
  const [y, m, d] = E2E_DAY.split('-').map(Number), noon = new Date(y, m - 1, d, 12, 0, 0, 0);
  for (let i = 0; i < 400; i++) if (juegoDel(fechaLocal(noon.getTime() + i * DAY)) === id) return noon.getTime() + i * DAY;
  return null;
}
/** Moves the page's clock to `ms`, keeping it running: what `?today` reads to know the day's game. */
const CLOCK = ms => `(()=>{ const off = ${ms} - Date.now(), R = Date;
  class D extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + off); } static now() { return R.now() + off; } }
  globalThis.Date = D; })()`;
const LANDINGS = [
  ...games.map(g => ({ name: g, route: routeOf(g), steps: PATHS[g].intro })),
  ...JUEGOS_DIA.map(j => j.id || j).filter(id => !only.length || only.includes(id))
    .map(id => ({ name: `${id} today`, route: rutaHoy(id), steps: [], day: dayOf(id) }))
    .filter(l => l.day != null),
  ...(!only.length || only.includes('copa') ? CUP_DAYS.map(s => ({ name: `copa day:${s}`, route: `cup/?test&demo=${s}`, steps: OPEN_DAY, fresh: 'cup/' })) : []),
];

/**
 * The main action of a landing: its Empezar or Play button if it has one (a variant picker or a lever above it is not the action),
 * else the first mode of a picker if there is one, else the first
 * visible button of the screen that is not in the header (back, language, share).
 */
const MEASURE = `(()=>{
  const root = document.querySelector('.screen.active') || document.body;
  // getClientRects, not offsetParent: a fixed button has no offsetParent and is still on screen
  const visible = x => x.getClientRects().length > 0 && x.getBoundingClientRect().height > 0 && getComputedStyle(x).visibility !== 'hidden';
  const outside = x => !x.closest('header, .topbar, nav, footer, details, dialog, .confirm, .lang-toggle, .lang-btn, .sound-toggle, .back');
  const mode = [...root.querySelectorAll('.mode, .opcion-modo')].filter(visible).filter(outside)[0];
  const start = [...root.querySelectorAll('#btn-empezar, #btn-play')].filter(visible)[0];
  const main = start || mode || [...root.querySelectorAll('#btn-crear, #btn-go-setup, .btn--yellow, .btn, button')].filter(visible).filter(outside)[0];
  if (!main) return JSON.stringify({ none: true });
  const r = main.getBoundingClientRect();
  return JSON.stringify({ name: (main.textContent || main.id).trim().replace(/\\s+/g, ' ').slice(0, 30), bottom: Math.round(r.bottom + scrollY), fold: innerHeight });
})()`;

let failures = 0;
/** The games that passed, as { id, route, width }: the push guard's stamp (landing-stamp.mjs). */
const passed = [];
for (const [width, height] of SIZES.filter(([w]) => !PART || String(w) === PART)) {
  const b = await launch({ dir: `${OUT}/profile-${width}`, out: OUT, width, height, clock: true });
  const failed = new Set();
  for (const { name: game, route, steps, fresh, day } of LANDINGS) {
    const before = failures;
    for (const lang of LANGS) {
      const labs = EN_LABS.includes(lang) ? `localStorage.setItem('${LABS_KEY}', '${lang}');` : '';
      await b.open(`${SITE}/${fresh || route}`);
      await b.evaluate(`localStorage.clear(); sessionStorage.clear(); localStorage.setItem('juegos-de-salon:lang', '${lang}'); ${labs} 1`);
      const clock = day && (await b.send('Page.addScriptToEvaluateOnNewDocument', { source: CLOCK(day) })).result.identifier;
      await b.open(`${SITE}/${route}`);
      if (clock) await b.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: clock });
      if (fresh) await b.settle(1000);
      // On its day, a `?today` link stays on its game: if it went elsewhere, the clock did not move
      if (day && !(await b.evaluate('location.href')).includes(route.split('&')[0])) {
        console.log(`✗ ${game} ${width}×${height} ${lang}: on ${fechaLocal(day)} it went to ${await b.evaluate('location.pathname')}`);
        failures++; continue;
      }
      for (const step of steps) { await b.evaluate(`(()=>{ ${step} ; return 1})()`); await sleep(700); }
      await b.settle(1000);
      const m = JSON.parse(await b.evaluate(MEASURE));
      const tag = `${game} ${width}×${height} ${lang}`;
      if (m.none) { console.log(`✗ ${tag}: no main button found`); failures++; continue; }
      if (m.bottom > m.fold) {
        failures++;
        console.log(`✗ ${tag}: «${m.name}» ends at ${m.bottom} px, ${m.bottom - m.fold} px below the fold`);
        await b.shot(`${game.replace(/[/: ]/g, '-')}-${width}-${lang}`);
      } else console.log(`✓ ${tag}: «${m.name}» ${m.fold - m.bottom} px to spare`);
    }
    if (failures > before) failed.add(game.split(' ')[0]);
  }
  b.close();
  passed.push(...games.filter(g => !failed.has(g)).map(id => ({ id, route: routeOf(id), width })));
}
await stamp(passed);
/**
 * Stamps the games that passed, for push-guard.mjs: only those whose cover files the server served
 * exactly as they are on disk, so a run against another folder or the live site vouches for nothing.
 */
async function stamp(list) {
  const same = [];
  for (const l of list) {
    let ok = true;
    for (const f of coverFiles(l.route)) {
      const served = await fetch(`${SITE}/${f.slice('public/'.length)}`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
      if (!served || !Buffer.from(served).equals(readFileSync(new URL(`../../${f}`, import.meta.url)))) { ok = false; break; }
    }
    if (ok) same.push(l);
  }
  try { if (same.length) record(same); } catch { /* not in a git worktree: nothing to stamp */ }
}

console.log(failures ? `\n✗ ${failures} landing(s) with the main button below the fold` : '\n✓ every landing shows its main button without scrolling');
process.exit(failures ? 1 : 0);
