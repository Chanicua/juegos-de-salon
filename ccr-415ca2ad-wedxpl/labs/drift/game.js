/**
 * Drift (Derrape): the page (C-2), the only file of the game that touches the DOM besides the scene.
 * Screens: cover → 3, 2, 1 → the stage → the result. Phase 1.1 of docs/rally/path-1-top-down.md: a
 * grey-box drive in the lab (D-395), to tune how the car feels with the owner.
 *
 * The loop: real elapsed time goes into an accumulator, clamped per frame; the engine runs whole fixed
 * steps (engine.js `run`); the scene draws once with what is left, to interpolate. The clock the
 * player reads is the engine's `g.t`, counted in steps, so a slow phone plays in slow motion and never
 * gets a different time.
 *
 * Memory (C-6, core section 10): the run is saved when it starts and at every gate. The page hidden
 * mid-run pauses it («En pausa · Toca para seguir», then a short 3, 2, 1). A reload offers to
 * continue: the car comes back stopped at the last gate with the clock as it was, plus the reset
 * penalty, so reloading never undoes a bad corner.
 */
import { $, $$, el, vibrate, confetti } from '../../assets/js/ui.js';
import { getLang, coverLangToggle, applyStatic, COMMON } from '../../assets/js/i18n.js';
import { SFX, soundToggle, initSound } from '../../assets/js/sound.js';
import { createSessionStore } from '../../assets/js/session.js';
import { trackStart, trackVisit, trackFinish } from '../../assets/js/transport/stats.js';
import { salidasFin } from '../../assets/js/fin.js';
import { coverWithDialogs } from '../../assets/js/cover-dialogs.js';
import { finDePartida } from '../../assets/js/ranking.js';
import { botonCompartir, taglineLine } from '../../assets/js/compartir.js';
import { result } from '../../assets/js/share-templates.js';
import { cuentaRegresiva, CUENTA_SALE_MS } from '../../assets/js/cuenta-regresiva.js';
import { labAccess } from '../../assets/js/lab-access.js';
import { GAME_ID, LOCALES } from './rules.js';
import { TRACKS, STAGES, circuitFor, loadDay } from './tracks.js';
import * as E from './engine.js';
import { escena } from './scene.js';
import { escena3d } from './scene3d.js';
import { scenery, solids, settingOf, people } from './scenery.js';
import { controls } from './input.js';
import { minimap } from './minimap.js';
import { raceAudio } from './audio.js';
import { COLOURS, NUMBER, current as livery, choose as chooseLivery } from './livery.js';
import { carSprite } from './car2d.js';
import { scoreOf, sectors, squares } from './result.js';
import { park, parked } from './finale.js';
import { pacerGhost, medalsOf, medalFor } from './pacer.js';
import { paceNotes, notesAhead, arrowPath } from './notes.js';
import { recorder, load as loadGhost, keep as keepGhost, better, poseAt, gapAt, raceProgress } from './ghost.js';
import { loadTuning, openTuning, isTuned, save as saveView, GHOSTS, applyScene, schemeKey } from './tuning.js';
// Its game.json as a module (node tools/generators/manifests.mjs): the facts are read from there
import manifest from '../../assets/js/manifests/labs/drift.js';

// Counts the visit on load, even if nobody plays (D-208)
trackVisit();

const store = createSessionStore(GAME_ID);
const lang = getLang();
const L = LOCALES[lang] || LOCALES.es;
const T = L.ui;
const C = COMMON[lang] || COMMON.es;
const GAP = new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'always' });
const fmt = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : '{' + k + '}'));
const TEST = new URLSearchParams(location.search).has('test');
const view = loadTuning();
/** The circuit a run plays: the test stage with `?test`, else the lab panel's pick, by default this week's. */
/** The day's circuit, once its pool is loaded (`loadDay`: only when a run needs it). */
let DAY = null;
const dayPool = () => loadDay().then(id => { DAY = id; return id; });
const stage = () => TRACKS[TEST ? 'test' : STAGES.includes(view.stage) ? view.stage : view.stage === 'day' && DAY ? DAY : circuitFor(Date.now())];

/** The run on screen: the engine's state and the loop's own. */
const S = { g: null, track: null, acc: 0, last: 0, live: false, paused: false, auto: false, frameMs: 0, raf: 0, tuned: false };
let sc = null, input = null;
/** The race's own sound (audio.js): the engine, the tyres, the crowds; woken at the first touch. */
const A = raceAudio();
/** The ghost: this run's recorder (none for a resumed run, which lost its start) and the record it races. */
const G = { rec: recorder(), ghost: null, own: null, recording: false, newRecord: false };
/**
 * The pace driver's ghost (pacer.js): until a circuit has a record on this phone, the run races the
 * intermediate driver's lap of it (the owner, 2026-11-27). Driven once per circuit and view, on Simple.
 */
const pacers = new Map();
function pacerFor(track, level = 'intermediate') {
  // On Simple whatever the player drives with: one bar for Simple and Pro (decision 17, one ranking)
  const scheme = 'simple', key = `${track.id}:${level}:${view.scene}:${scheme}:${view.reach}`;
  if (!pacers.has(key)) pacers.set(key, pacerGhost(track, { view: view.scene === '3d' ? '3d' : '2d', reach: view.reach || 75, scheme, level }));
  return pacers.get(key);
}
/** The medals of a circuit in the chosen view (option B): the expert's and the intermediate's laps. */
const medalsFor = track => medalsOf(pacerFor(track, 'expert'), pacerFor(track, 'intermediate'));

function showScreen(id) {
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
  document.body.classList.toggle('jugando', id === 'screen-play');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

const save = (done = false) => store.save({ mode: 'solo', track: S.track.id, snap: E.snapshot(S.g), done });

/* ---------------- Cover ---------------- */
function renderResumeSlot() {
  const slot = $('#resume-slot');
  slot.innerHTML = '';
  const saved = store.load();
  if (!saved || saved.done || !saved.snap || !TRACKS[saved.track]) return;
  slot.append(el('div', { class: 'panel pop' },
    el('p', { class: 'lead' }, T.resumeTitle),
    el('div', { class: 'btn-row' },
      el('button', { class: 'btn btn--cyan btn--sm', id: 'btn-resume', onClick: () => { SFX.tap(); resume(saved); } }, T.resume),
      el('button', { class: 'btn btn--ghost btn--sm', onClick: () => { store.clear(); renderResumeSlot(); } }, T.delete),
    ),
  ));
}

/* ---------------- A run ---------------- */
function begin(g, track) {
  S.track = TRACKS[track.id] ? track : stage();
  S.g = g;
  S.acc = 0; S.live = false; S.paused = false; S.tuned = isTuned(view); S.ending = null;
  $('#map').hidden = $('#btn-reset').hidden = false;
  // The ghost of this circuit's record on this phone; a run is recorded only from its start
  G.own = TEST ? null : loadGhost(g.track.id, g.track.length);
  // Who it races (the cover's pick, option C): the record (the intermediate until there is one), or a driver
  G.ghost = TEST ? null : view.ghost === 'mine' ? G.own || pacerFor(g.track) : pacerFor(g.track, view.ghost) || G.own;
  // What the result's squares measure each stretch against: the record, or the intermediate until there is one
  G.par = TEST ? null : G.own || pacerFor(g.track);
  G.rec.reset(); G.recording = !g.t; G.newRecord = false;
  N.notes = paceNotes(g.track); N.key = null;
  showScreen('screen-play');
  sc = sceneFor(view.scene);
  sc.resize();
  setControls();
  $('#hint').classList.toggle('fuera', !!S.g.t);
  $('#pause').hidden = true;
  paintHud();
  cancelAnimationFrame(S.raf);
  S.last = performance.now();
  S.raf = requestAnimationFrame(frame);
  countdown();
}

/**
 * The scene the cover's choice asks for: from above (scene.js) or from behind the car (scene3d.js).
 * A canvas keeps the kind of context it was first given, so a change of view starts on a fresh one;
 * a phone without WebGL plays from above.
 */
function sceneFor(want) {
  if (sc && (sc.kind || '2d') === want) return sc;
  const fresh = () => { const c = $('#canvas'), n = c.cloneNode(false); c.replaceWith(n); return n; };
  if (sc) { sc.dispose(); fresh(); }
  let made = want === '3d' ? escena3d($('#canvas')) : null;
  if (!made) { if (want === '3d') fresh(); made = escena($('#canvas')); }
  return made;
}

/** The rules, with step 2 in the words of the chosen view's controls (one finger is 3D's default). */
function renderHow() {
  const second = { simple: T.howSimple, stick: T.howStick }[view[schemeKey(view)]];
  $('#how').replaceChildren(...L.como.map((s, i) => el('li', {}, i === 1 && second ? second : s)));
}

/** The cover's choice of controls (decision 17): Simple or Pro (the wheel and pedal), for both views. */
function renderControlsPick() {
  const pick = $('#controls-pick');
  pick.setAttribute('aria-label', T.controlsLabel);
  const paint = () => pick.replaceChildren(...[['simple', T.ctlSimple], ['wheel', T.ctlPro]].map(([k, label]) => el('button', {
    type: 'button', class: view[schemeKey(view)] === k ? 'on' : '', 'aria-pressed': String(view[schemeKey(view)] === k), 'data-controls': k,
    onClick: () => { SFX.tap(); view.scheme = view.scheme3d = k; saveView(view); paint(); renderHow(); },
  }, label)));
  paint();
}

/** The cover's choice of ghost: my record, the intermediate driver or the expert, kept on this phone. */
function renderGhostPick() {
  const pick = $('#ghost-pick');
  pick.setAttribute('aria-label', T.ghostLabel);
  const name = { mine: T.ghostMine, intermediate: T.ghostIntermediate, expert: T.ghostExpert };
  const paint = () => pick.replaceChildren(...GHOSTS.map(k => el('button', {
    type: 'button', class: view.ghost === k ? 'on' : '', 'aria-pressed': String(view.ghost === k), 'data-ghost': k,
    onClick: () => { SFX.tap(); view.ghost = k; saveView(view); paint(); },
  }, name[k])));
  paint();
}

/** The cover's car (the redesign B1): its colour and its number, kept on this phone, the car drawn as it will race. */
function renderLivery() {
  $('#livery-title').textContent = T.liveryTitle;
  const colours = $('#livery-colours'), num = $('#livery-number'), car = $('#livery-car');
  colours.setAttribute('aria-label', T.liveryColour);
  const set = change => { chooseLivery({ ...livery(), ...change }); paint(); };
  const paint = () => {
    const lv = livery();
    colours.replaceChildren(...Object.entries(COLOURS).map(([k, c]) => el('button', {
      type: 'button', class: lv.colour === k ? 'on' : '', 'aria-pressed': String(lv.colour === k), 'aria-label': T.colours[k], 'data-colour': k,
      onClick: () => { SFX.tap(); set({ colour: k }); },
    }, el('span', { class: 'dr-dot', style: `--c: ${c}` }))));
    if (document.activeElement !== num) num.value = lv.number;
    // The car itself, pointing up as it races, from the race's own sprite (drawn y up, as the scenes do)
    const dpr = Math.min(3, window.devicePixelRatio || 1), h = car.clientHeight || 104, art = carSprite(h * dpr / 4.9, lv);
    car.width = art.img.height; car.height = art.img.width;
    const x = car.getContext('2d');
    x.setTransform(1, 0, 0, 1, car.width / 2, car.height / 2); x.rotate(-Math.PI / 2); x.scale(1, -1);
    x.clearRect(-car.height, -car.width, 2 * car.height, 2 * car.width); x.drawImage(art.img, -art.img.width / 2, -art.img.height / 2);
  };
  const step = d => { SFX.tap(); set({ number: Math.min(NUMBER.max, Math.max(NUMBER.min, livery().number + d)) }); };
  $('#livery-less').setAttribute('aria-label', T.liveryLess); $('#livery-less').onclick = () => step(-1);
  $('#livery-more').setAttribute('aria-label', T.liveryMore); $('#livery-more').onclick = () => step(1);
  num.setAttribute('aria-label', T.liveryNumber); num.min = NUMBER.min; num.max = NUMBER.max;
  num.onchange = () => { set({ number: num.value }); num.value = livery().number; };
  paint();
}

/** What the car can hit on this stage: the trees and rocks of the setting the scene draws. */
function arm(track) {
  const land = scenery(track, settingOf(track, view.setting));
  track.solids = solids(land);
  // Where the car parks after the finish (finale.js): the pits, on a circuit with room for them
  track.pit = land.pit;
  // Where the crowds are heard (audio.js): the grandstands and the fans at the bends
  track.crowds = [...(land.stands || []), ...people(track).crowd.filter(c => c.kind === 'fan')];
  return track;
}

function startRun() {
  // One tap, one run (C-14): a second tap while the stage is already up does nothing
  if ($('#screen-play').classList.contains('active')) return;
  newRun();
}

/** A fresh run on the stage the panel picks. */
function newRun() {
  const track = arm(E.buildTrack(stage()));
  begin(E.newGame({ track }), stage());
  save();
  trackStart({ game: GAME_ID, mode: 'solo', players: 1 }); // usage signal (C-7, D-210)
}

function resume(saved) {
  if ($('#screen-play').classList.contains('active')) return;
  const def = TRACKS[saved.track];
  const g = E.restore(saved.snap, arm(E.buildTrack(def)));
  // Back stopped where it was saved; a run already under way pays the reset, so reloading undoes nothing
  Object.assign(g.car, { vx: 0, vy: 0, steer: 0, slip: 0, speed: 0, px: g.car.x, py: g.car.y, ph: g.car.h });
  if (g.t > 0) g.penalty += E.TUNING.resetPenalty;
  // Its clock goes on with the first throttle, as at the start (with the countdown, at its «¡A correr!»)
  if (g.mode === 'play') g.mode = 'ready';
  begin(g, def);
  save();
}

/** The controls of the scheme chosen in the tuning panel, and their first-run hint. */
function setControls() {
  input?.dispose();
  input = controls($('#stage'), { scheme: view[schemeKey(view)], reach: view.reach, onFirst: () => $('#hint').classList.add('fuera') });
  const hint = $('#hint');
  hint.dataset.scheme = input.scheme;
  hint.replaceChildren(...(input.scheme === 'wheel' ? [T.hintSteer, T.hintPedal] : [{ simple: T.hintSimple, stick: T.hintStick }[input.scheme] || T.hint]).map(x => el('span', {}, x)));
}

/**
 * No countdown while the game is in the lab (the owner, 2026-11-27: three seconds lost on every
 * test): the stage is live at once and the clock waits for the first throttle, as it always did.
 * `COUNTDOWN = true` brings back the shared 3, 2, 1 (decided before a launch, PROGRESS.md "Later").
 */
const COUNTDOWN = false;

/** The shared 3, 2, 1; control comes back when it says «¡A correr!». Without it, control is at once. */
function countdown() {
  if (!COUNTDOWN) {
    if (S.g.mode !== 'done') { S.live = true; S.last = performance.now(); }
    return;
  }
  S.live = false;
  cuentaRegresiva({ titulo: T.title, ya: T.go }).then(() => {
    if (S.g.mode === 'done') return;
    S.live = true;
    S.last = performance.now();
    // The clock of a resumed run goes on at the first step, as it stopped
    if (S.g.t > 0 && S.g.mode === 'ready') S.g.mode = 'play';
  });
}

function frame(now) {
  const g = S.g;
  if (!$('#screen-play').classList.contains('active')) { A.quiet(); return; }
  const dt = (now - S.last) / 1000;
  S.last = now;
  const t0 = performance.now();
  if (S.live && !S.paused) {
    S.acc = E.run(g, pitting(g) ? x => park(x, x.track.pit) : S.auto ? E.autopilot : () => input.read(), dt, S.acc);
    if (G.recording) G.rec.add(g);
    if (g.events.length) g.events.splice(0).forEach(play);
    A.update(g, S.track.crowds);
  } else A.quiet();
  // Backing up: the pedal's gauge shows «R» (the car's forward speed, along its nose, below zero)
  const back = g.car.vx * Math.cos(g.car.h) + g.car.vy * Math.sin(g.car.h) < -0.3;
  if (back !== S.back) { S.back = back; $('#stage').classList.toggle('dr-backing', back); }
  const ghost = G.ghost && g.mode !== 'done' ? poseAt(G.ghost, g.t) : null;
  sc.draw(g, S.live ? S.acc / E.STEP : 0, view, ghost);
  paintHud(ghost);
  if (S.ending) ending(now);
  S.frameMs = S.frameMs * 0.9 + (performance.now() - t0) * 0.1;
  S.raf = requestAnimationFrame(frame);
}

/** What the engine said, heard and felt. */
function play(e) {
  A.event(e);
  if (e.type === 'gate') {
    SFX.reveal(); vibrate(15);
    // The split against the ghost (not at a lap's end: the lap's time shows there)
    const gap = G.ghost && e.gate < S.g.track.gates.length - 1 ? gapAt(G.ghost, raceProgress(S.g), S.g.t) : null;
    if (gap !== null) { const d = Math.round(gap * 10) / 10 || 0; flash(fmt(T.ghostGap, { d: GAP.format(d) }), d < 0 ? 'ahead' : ''); }
    if (S.g.mode !== 'done') save();
  }
  // A lap's time; the best so far in gold, from the second lap on
  else if (e.type === 'lap' && S.g.track.laps > 1) {
    const best = e.best && e.lap > 0;
    flash(fmt(best ? T.lapBest : T.lapTime, { n: e.lap + 1, clock: E.clock(e.ms) }), best ? 'best' : '');
    if (best) SFX.pass();
  } else if (e.type === 'miss') { SFX.error(); vibrate(60); save(); }
  else if (e.type === 'reset') SFX.tap();
  else if (e.type === 'crash') crashed();
  else if (e.type === 'charge') vibrate(12 * e.level);
  else if (e.type === 'turbo') { SFX.pass(); vibrate([20, 30, 20 * e.level]); }
  // A hop over a small bump makes no noise: only a real flight (off a ramp, over a crest) does
  else if (e.type === 'jump' && !e.crest) SFX.flip();
  else if (e.type === 'land' && e.t > 0.25) { SFX.dice(); vibrate(40); }
  else if (e.type === 'finish') finish();
}

/** A crash: the bang, a buzz, and «💥» rising from the car (the scene draws the impact itself). */
function crashed() {
  SFX.hit(); vibrate(90);
  const tag = el('div', { class: 'dr-hit', 'aria-hidden': 'true' }, '💥');
  $('#stage').append(tag);
  setTimeout(() => tag.remove(), 1200);
  if (S.g.mode !== 'done') save();
}

/** A pill over the road for a moment: a lap's time, a split (`kind`: 'ahead' green, 'best' gold). */
function flash(text, kind = '') {
  $('#stage').querySelectorAll('.dr-flash').forEach(x => x.remove());
  const tag = el('div', { class: 'dr-flash' + (kind ? ` dr-flash--${kind}` : ''), role: 'status' }, text);
  $('#stage').append(tag);
  setTimeout(() => tag.remove(), 1700);
}

let map = null;
function paintHud(ghost = null) {
  const g = S.g;
  (map ||= minimap($('#map'))).draw(g, ghost);
  $('#clock').textContent = E.clock(g.t);
  const pen = $('#penalty');
  pen.hidden = !g.penalty;
  if (g.penalty) pen.textContent = fmt(T.penalty, { s: Math.round(g.penalty / 1000) });
  // The lap on a circuit raced more than once (the redesign A4), else the gate
  const total = g.track.gates.length, laps = g.track.laps;
  $('#gate').textContent = laps > 1 ? fmt(T.lapOf, { n: Math.min(g.lap + 1, laps), total: laps }) : fmt(T.gateOf, { n: Math.min(g.gate + 1, total), total });
  // The gap to the ghost at this point of the lap: green ahead, plain behind
  const gap = G.ghost && g.mode === 'play' ? gapAt(G.ghost, raceProgress(g), g.t) : null, gl = $('#ghost-gap');
  gl.hidden = gap === null;
  if (gap !== null) {
    const d = Math.round(gap * 10) / 10 || 0;   // the tenth shown, and its colour, agree (no green «+0,0»)
    gl.textContent = fmt(T.ghostGap, { d: GAP.format(d) }); gl.classList.toggle('dr-ghost--ahead', d < 0);
  }
  $('#btn-reset').classList.toggle('dr-offer', E.needsReset(g));
  paintNote(g);
  paintTurbo(g);
}

/** The drift's charge: each segment filled as far as the drift has gone toward its level; lit while the turbo burns. */
function paintTurbo(g) {
  const box = $('#turbo'), L = E.TUNING.driftLevels, on = g.boost > 0;
  const show = g.mode === 'play' && (g.drift > 0 || on);
  box.hidden = !show;
  if (!show) return;
  [...box.children].forEach((seg, i) => {
    const from = i ? L[i - 1] : 0, fill = on ? (i < g.boostLevel ? 1 : 0) : Math.max(0, Math.min(1, (g.drift - from) / (L[i] - from)));
    seg.style.setProperty('--fill', `${Math.round(fill * 100)}%`);
  });
  box.classList.toggle('dr-turbo--on', on);
  box.classList.toggle('dr-turbo--ready', !on && g.driftLevel > 0);
}

/* ---------------- Pace notes (notes.js): the next bend before it comes ---------------- */
const N = { notes: [], key: null };
const SVG = 'http://www.w3.org/2000/svg';
function bendOf(n) {
  const { line, head } = arrowPath(n.dir, n.grade);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('aria-hidden', 'true');
  for (const [d, cls] of [[line, 'line'], [head, 'head']]) {
    const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); svg.append(p);
  }
  return el('span', { class: 'dr-note-bend', 'data-grade': n.grade }, svg, String(n.grade) + (n.tightens ? '!' : ''));
}
/** Shows the note(s) ahead of the car, rebuilt only when they change. */
function paintNote(g) {
  const live = g.mode === 'play' || g.mode === 'ready';
  const now = live ? notesAhead(N.notes, g.progress, g.car.speed, g.track.length, g.track.loop) : [];
  const key = now.map(n => n.s).join();
  if (key === N.key) return;
  N.key = key;
  const box = $('#note');
  box.hidden = !now.length;
  if (!now.length) return;
  box.replaceChildren(...now.map(bendOf));
  const say = n => fmt(n.dir === 'L' ? T.noteL : T.noteR, { g: n.grade }) + (n.tightens ? ', ' + T.noteTight : '');
  box.setAttribute('aria-label', now.map(say).join(', ' + T.noteThen + ' '));
}

/* ---------------- Pause (C-6) ---------------- */
function pause() {
  if (!S.g || S.g.mode === 'done' || S.paused || !$('#screen-play').classList.contains('active')) return;
  S.paused = true;
  input?.release();
  $('#pause').hidden = false;
}
function unpause() {
  if (!S.paused) return;
  S.paused = false;
  $('#pause').hidden = true;
  countdown();
}

/** Out of a paused run to the cover: the run stays saved, offered there to resume. */
function leaveRun() {
  cancelAnimationFrame(S.raf);
  input?.release();
  if (S.g && S.g.mode !== 'done') save();
  S.paused = false; $('#pause').hidden = true;
  showScreen('screen-intro');
  renderResumeSlot();
}

/* ---------------- Result (C-19) ---------------- */
function finish() {
  const g = S.g;
  const time = E.clock(E.total(g));
  // A clean run faster than the record becomes the ghost (not the autopilot's, nor the test stage's)
  const run = G.recording && !S.auto && !TEST ? G.rec.ghost(g) : null;
  // (the pace driver's ghost is never kept: a first clean run is the player's own record)
  if (better(run, G.own)) G.newRecord = keepGhost(run);
  save(true);
  trackFinish({ ganador: null, detalle: time });
  SFX.win(); vibrate([20, 40, 60]);
  // On a circuit the car rolls on to the pits while the camera swings round, and the result waits for
  // it to stop there (a tap skips it); elsewhere the result comes as before
  // (the hint, the map and ↺ step aside: nothing covers the car and its crew)
  if (pitting(g)) { S.ending = { t0: performance.now(), still: 0 }; $('#hint').classList.add('fuera'); $('#map').hidden = $('#btn-reset').hidden = true; }
  else setTimeout(() => renderResult(), 900);
}

/** After a circuit's finish: the pits' driver has the wheel (finale.js). */
const pitting = g => g.mode === 'done' && !!g.track.pit;

/** The finish's last seconds: the result once the car has stood still by the pits a moment, or at most 10 s on. */
const ENDING = { settle: 1300, most: 10000 };
function ending(now) {
  const e = S.ending, g = S.g;
  if (!e.still && parked(g, g.track.pit)) e.still = now;
  if ((e.still && now - e.still > ENDING.settle) || now - e.t0 > ENDING.most) endNow();
}
function endNow() {
  if (!S.ending) return;
  S.ending = null;
  renderResult();
}

function renderResult() {
  const g = S.g;
  const time = E.clock(E.total(g));
  $('#result-time').textContent = time;
  const p = Math.round(g.penalty / 1000), clock = E.clock(g.t);
  $('#result-detail').textContent = p ? fmt(T.withPenalty, { clock, s: p }) : T.clean;
  // The record: a new one, or the one still standing
  const rec = $('#result-ghost');
  rec.hidden = !G.newRecord && !G.ghost;
  // Against a driver's ghost: by how much the run beat it or was beaten
  const vs = G.ghost?.sim ? E.total(g) - G.ghost.time : null, expert = G.ghost?.sim === 'expert';
  const pacer = vs === null ? '' : fmt(vs < 0 ? (expert ? T.expertBeat : T.pacerBeat) : (expert ? T.expertLost : T.pacerLost), { s: GAP.format(Math.abs(vs) / 1000).replace(/^[+−-]/, '') });
  // The medal it earned, and the time of the next one up (option B; none on the test stage)
  const medals = TEST ? null : medalsFor(g.track), medal = medalFor(E.total(g), medals);
  const m = $('#result-medal');
  m.hidden = !medals;
  if (medals) m.textContent = medal === 'gold' ? T.medalGold
    : fmt({ silver: T.medalSilver, bronze: T.medalBronze }[medal] || T.medalNone, { clock: E.clock(medals[{ silver: 'gold', bronze: 'silver' }[medal] || 'bronze']) });
  rec.textContent = [pacer, G.newRecord ? T.ghostRecord : !G.ghost?.sim && G.ghost ? fmt(T.ghostBest, { clock: E.clock(G.ghost.time) }) : ''].filter(Boolean).join(' ');
  // The laps (the best in gold), the score against par, and each stretch against the record (the redesign A6)
  const laps = $('#result-laps'), best = g.lapTimes.indexOf(E.bestLap(g));
  laps.hidden = g.lapTimes.length < 2;
  laps.replaceChildren(...g.lapTimes.flatMap((ms, i) => [i ? ' · ' : '', el(i === best ? 'strong' : 'span', { class: i === best ? 'dr-lap--best' : '' }, fmt(T.lapShort, { n: i + 1, clock: E.clock(ms).replace(/^0:0?/, '') }))]));
  const score = medals ? scoreOf(E.total(g), medals) : null;
  $('#result-score').hidden = score === null;
  $('#result-score').textContent = score === null ? '' : fmt(T.score, { n: score });
  const marks = sectors(g.track, g.splits, G.par), grid = squares(marks);
  const sec = $('#result-sectors');
  sec.hidden = !grid;
  sec.replaceChildren(...(grid ? [el('p', { class: 'muted' }, G.own ? T.sectorsMine : T.sectorsPacer), el('p', { class: 'dr-squares', 'aria-hidden': 'true' }, grid)] : []));
  const shareLines = [fmt(T.shareLine, { time }), ...(score === null ? [] : [fmt(T.shareScore, { n: score })]), ...(grid ? [grid] : [])];
  $('#result-actions').replaceChildren(
    el('button', { class: 'btn btn--yellow', id: 'btn-again', onClick: () => { SFX.tap(); A.wake(); startRun(); } }, T.again),
    botonCompartir({
      rotulo: T.shareRotulo, id: 'btn-share', alTocar: () => SFX.tap(),
      avisos: { copied: C.shareCopied, downloaded: C.shareDownloaded },
      armar: async () => ({ titulo: T.title, url: location.origin + location.pathname, texto: result({ head: { emoji: manifest.emoji, title: T.title, context: T.shareContext }, tagline: taglineLine(manifest.tagline, lang), lines: shareLines }) }),
    }));
  $('#result-exits').replaceChildren(salidasFin('lab', { lang, raiz: '../../' }));
  // Whether this game records scores is the owner's decision 8 (docs/rally/PROGRESS.md, before phase
  // 1.5): until then a run is a game played alone, which the rankings do not count
  finDePartida({ juego: GAME_ID, modo: 'solo', alTocar: () => SFX.tap() });
  confetti();
  showScreen('screen-result');
}

/* ---------------- Start ---------------- */
function init() {
  document.documentElement.lang = lang;
  document.title = T.docTitle;
  applyStatic(T);
  $('#lang-slot').append(coverLangToggle());
  $('#sound-slot').append(soundToggle());
  initSound();
  renderHow();
  // Instrucciones and Entrar as dialogs behind the lab flag cover-dialogs (C-8)
  coverWithDialogs($('#screen-intro'), { lang, alTocar: () => SFX.tap() });
  $('#btn-play').addEventListener('click', () => { SFX.tap(); A.wake(); startRun(); });
  $('#btn-reset').setAttribute('aria-label', T.resetLabel);
  $('#btn-reset').addEventListener('click', () => { if (S.live && !S.paused) E.reset(S.g); });
  $('#pause').addEventListener('pointerdown', ev => { ev.stopPropagation(); unpause(); });
  // ⏸ pauses; while paused, its overlay leads back to the cover (the run is kept, to resume there)
  $('#btn-pause').setAttribute('aria-label', T.pauseLabel);
  $('#btn-pause').addEventListener('click', () => { SFX.tap(); pause(); });
  const leave = $('#btn-leave');
  leave.textContent = C.atras;
  leave.addEventListener('pointerdown', ev => ev.stopPropagation());
  leave.addEventListener('click', () => { SFX.tap(); leaveRun(); });
  // A tap while the car rolls to the pits goes straight to the result
  $('#stage').addEventListener('pointerdown', () => { A.wake(); if (S.ending) endNow(); });
  addEventListener('keydown', () => A.wake());
  // The tuning panel, only with a lab key (core section 12): it pauses the run while open
  const tune = $('#btn-tune');
  tune.setAttribute('aria-label', T.tuneOpen);
  labAccess().then(ok => { tune.hidden = !ok; }).catch(() => {});
  tune.addEventListener('click', () => {
    const was = S.paused;
    S.paused = true; input?.release();
    openTuning({ T, view, frameMs: () => S.frameMs, onClose: () => {
      S.tuned = S.tuned || isTuned(view);
      // Another stage picked in the panel: a new run on it (the day's, once its pool is here)
      if (view.stage === 'day' && !DAY) { dayPool().then(() => { if (S.g) newRun(); if (!was) S.paused = false; }); return; }
      if (S.g && S.track.id !== stage().id) { newRun(); return; }
      // Another view: its scene on a fresh canvas, its own values already in TUNING
      if (S.g && (sc?.kind || '2d') !== view.scene) { sc = sceneFor(view.scene); sc.resize(); renderHow(); }
      renderControlsPick(); renderHow();
      // Another setting grows other trees: the car hits what it sees
      if (S.g) arm(S.g.track);
      // The controls are rebuilt with the panel's scheme and thumb travel; a new scheme shows its hint again
      if (S.g && input) { const changed = input.scheme !== view[schemeKey(view)], gone = $('#hint').classList.contains('fuera'); setControls(); $('#hint').classList.toggle('fuera', gone && !changed); }
      S.last = performance.now();
      if (!was) { S.paused = false; if (S.live) countdown(); }
    } });
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('pagehide', pause);
  addEventListener('resize', () => sc?.resize());
  renderGhostPick();
  renderLivery();
  renderControlsPick();
  renderResumeSlot();
  // The day's pool, when the panel chose it or a saved run is on it
  if (view.stage === 'day' || /^d\d/.test(store.load()?.track || '')) dayPool().then(renderResumeSlot).catch(() => {});
}

// The hook for the end-to-end tests (C-14): the run, the autopilot, pause and reset
window.__drift = {
  S,
  get g() { return S.g; },
  /** The values the car drives with now (each view has its own set). */
  get tuning() { return { ...E.TUNING }; },
  /** The view on screen: '2d' or '3d' (a phone without WebGL plays 2D whatever it chose). */
  get scene() { return sc ? sc.kind || '2d' : null; },
  /** What the controls read now ({ steer, throttle, brake, handbrake }). */
  get input() { return input ? input.read() : null; },
  /** The race's sound now: { running, hz, gear, skid, gravel, crowd } (audio.js). */
  get audio() { return { ...A.state }; },
  /** What the result measured: { score, marks } (result.js). */
  get result() { return { score: S.g && !TEST ? scoreOf(E.total(S.g), medalsFor(S.g.track)) : null, marks: S.g ? sectors(S.g.track, S.g.splits, G.par) : null }; },
  autopilot(on = true) { S.auto = !!on; },
  pause, unpause,
  reset: () => S.g && E.reset(S.g),
  /** Drives the rest of the run with the autopilot at once, to reach the result fast (look.mjs). */
  drive() {
    const g = S.g;
    if (g.mode === 'ready') g.mode = 'play';
    for (let i = 0; i < 120 * 600 && g.mode !== 'done'; i++) E.step(g, E.autopilot(g));
    g.events.splice(0).forEach(play);
    // And on to the pits at once: the result follows as the car stands there
    for (let i = 0; i < 120 * 20 && pitting(g) && !parked(g, g.track.pit); i++) E.step(g, park(g, g.track.pit));
    g.events.length = 0;
  },
  countdownMs: COUNTDOWN ? 3000 + CUENTA_SALE_MS : 0,
};
init();
