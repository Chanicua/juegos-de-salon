// Drift (lab): the grey-box drive to the result (docs/rally/core.md, section 13). On the three-gate test
// stage (?test), «Jugar» double-tapped (one run, C-14), no countdown in the lab (the owner), then the hook
// window.__drift switches on the autopilot and the page's own loop drives the stage: the HUD counts the
// gates, the result shows the time and the exits back to the lab, at 375 and 320 px with no sideways
// scroll. It asserts on __drift.g, never on pixels or frame rate (CI's Chrome draws in software).
// Touch through the real controls: wheel and pedal at 375 (accelerate, steer, brake while turning),
// one finger at 320 (in 3D, the default view). Then: the page hidden pauses, a reload offers to continue,
// a crash dents the car and the run goes on (no lives since the redesign), ⏸ pauses and leads back to the
// cover, the stage fills the screen. Last, on this week's circuit: a kept record races the run as a ghost,
// the pace notes read the bends ahead, and the turbo's gauge shows the drift's charge.
import { output } from '../output.mjs';
import { launch, sleep } from '../cdp.mjs';
import { doubleTap } from '../double-tap.mjs';

const SITE = process.env.SITE || 'http://localhost:8765';
const OUT = output();
const URL = SITE + '/labs/drift/?test';
let failures = 0;
const ok = (cond, msg) => { console.log((cond ? '✓ ' : '✗ ') + msg); if (!cond) failures++; };

for (const width of [375, 320]) {
  const b = await launch({ port: 0, dir: OUT + '/p' + width, out: OUT, width, height: 700 });
  await b.go(URL); await b.evaluate('localStorage.clear(); sessionStorage.clear(); 1');
  // The 375 run plays the 2D fallback, as the lab's panel saves it, with Pro (the wheel and pedal) chosen
  // on the cover; the 320 run plays the default: 3D (2D where this Chrome has no WebGL) with Simple
  if (width === 375) await b.evaluate(`localStorage.setItem('juegos-de-salon:drift:tuning', JSON.stringify({ v: 4, tuning: {}, view: { scene: '2d' } })); 1`);
  await b.go(URL);
  // The cover's controls (the redesign, A3): Simple by default, Pro to choose, kept on the phone
  ok(await b.evaluate("document.querySelector('#controls-pick [data-controls=simple]')?.getAttribute('aria-pressed') === 'true' && !!document.querySelector('#controls-pick [data-controls=wheel]')"), `${width}: the cover offers Simple (chosen) and Pro`);
  ok(/Simple/.test(await b.evaluate("document.getElementById('how').children[1].textContent")), `${width}: the rules explain Simple`);
  await b.shot(`cover-${width}`);
  if (width === 375) {
    await b.evaluate("document.querySelector('#controls-pick [data-controls=wheel]').click(); 1");
    ok(await b.evaluate("document.querySelector('#controls-pick [data-controls=wheel]').getAttribute('aria-pressed') === 'true' && JSON.parse(localStorage.getItem('juegos-de-salon:drift:tuning')).view.scheme === 'wheel'"), `${width}: tapping Pro chooses it and keeps it`);
  }
  // The car (the redesign B1): the car's own colour and number, a colour and a number chosen and kept
  ok(await b.evaluate("document.querySelectorAll('#livery-colours button').length === 6 && document.querySelector('#livery-colours [data-colour=pink]').getAttribute('aria-pressed') === 'true' && document.getElementById('livery-number').value === '17'"), `${width}: the cover's car: six colours, pink and 17 to start`);
  await b.evaluate("document.querySelector('#livery-colours [data-colour=green]').click(); const n = document.getElementById('livery-number'); n.value = '41'; n.dispatchEvent(new Event('change')); document.getElementById('livery-more').click(); 1");
  ok(await b.evaluate("(l => l.colour === 'green' && l.number === 42)(JSON.parse(localStorage.getItem('juegos-de-salon:drift:livery')))") && await b.evaluate("document.querySelector('#livery-colours [data-colour=green]').getAttribute('aria-pressed') === 'true' && document.getElementById('livery-number').value === '42'"), `${width}: the cover's car: green, 41 typed and + makes 42, kept on the phone`);
  ok(await b.evaluate("(c => c.width > 0 && c.height > c.width)(document.getElementById('livery-car'))"), `${width}: the cover's car is drawn, pointing up`);
  await b.evaluate("document.querySelector('.dr-livery').scrollIntoView({ block: 'center' }); 1");
  await b.shot(`cover-car-${width}`);
  await b.evaluate("scrollTo(0, 0); 1");
  await doubleTap(b, '#btn-play');
  ok(await b.until("document.querySelector('#screen-play.active') && !!window.__drift.g", 2000), `${width}: «Jugar» opens the stage`);
  ok(await b.evaluate("!document.getElementById('cuenta')"), `${width}: no countdown in the lab`);
  ok(await b.until("window.__drift.S.live", 1000), `${width}: the stage is live at once`);
  // Touch, through the page's real controls: pointer events on the stage, relative to where each thumb lands
  const box = JSON.parse(await b.evaluate("JSON.stringify(document.getElementById('stage').getBoundingClientRect())"));
  const finger = (id, x, y) => b.evaluate(`(() => { const s = document.getElementById('stage'), o = { pointerId: ${id}, clientX: ${x}, clientY: ${y}, bubbles: true, button: 0 };
    s.dispatchEvent(new PointerEvent('pointerdown', o)); return 1 })()`);
  const move = (id, x, y) => b.evaluate(`(() => { document.getElementById('stage').dispatchEvent(new PointerEvent('pointermove', { pointerId: ${id}, clientX: ${x}, clientY: ${y}, bubbles: true })); return 1 })()`);
  const lift = id => b.evaluate(`(() => { document.getElementById('stage').dispatchEvent(new PointerEvent('pointerup', { pointerId: ${id}, bubbles: true })); return 1 })()`);
  const car = async () => JSON.parse(await b.evaluate('JSON.stringify({ h: window.__drift.g.car.h, v: window.__drift.g.car.speed, mode: window.__drift.g.mode })'));
  const lx = box.x + box.width * 0.25, rx = box.x + box.width * 0.75, y = box.y + box.height * 0.6;
  ok((await car()).mode === 'ready', `${width}: the car waits for the throttle, and the clock with it`);
  if (width === 375) {
    // Wheel and pedal (the default): the right thumb held accelerates and starts the clock
    await finger(8, rx, y); await sleep(900);
    const a = await car();
    ok(a.mode === 'play' && a.v > 3, `${width}: wheel and pedal: holding the right thumb accelerates (${a.v.toFixed(1)} m/s)`);
    ok(await b.evaluate("document.querySelectorAll('.dr-touch').length === 1"), `${width}: the thumb's pedal gauge shows`);
    ok(await b.evaluate(`document.querySelector('.dr-touch--pedal').getBoundingClientRect().bottom < ${y} - 40`), `${width}: the pedal gauge sits above the thumb, where the thumb does not cover it`);
    ok(await b.evaluate("document.getElementById('hint').classList.contains('fuera')"), `${width}: the first touch sends the hint away`);
    // The left thumb lands and slides right: the car turns right (clockwise: the heading goes down)
    await finger(7, lx, y); await move(7, lx + 60, y); await sleep(600);
    const b1 = await car();
    ok(b1.h < a.h - 0.05, `${width}: sliding the left thumb right turns the car right (${a.h.toFixed(2)} → ${b1.h.toFixed(2)})`);
    // Braking while turning: the pedal slid down
    await move(8, rx, y + 70); await sleep(500);
    const c = await car();
    ok(await b.evaluate('window.__drift.g.car.brake > 0.5 && window.__drift.g.car.steer > 0.5'), `${width}: the car knows the brake and the wheel applied (its brake lights and front wheels)`);
    const knob = JSON.parse(await b.evaluate("JSON.stringify([document.querySelector('.dr-touch--pedal').getBoundingClientRect(), document.querySelector('.dr-touch--pedal .dr-touch-dot').getBoundingClientRect()])"));
    ok(knob[1].y + knob[1].height / 2 > knob[0].y + knob[0].height * 0.6, `${width}: the pedal's knob goes down the bar into the brake`);
    ok(c.v < b1.v - 1 && c.h < b1.h, `${width}: the pedal slid down brakes, and the car still turns (${b1.v.toFixed(1)} → ${c.v.toFixed(1)} m/s)`);
    // Reverse (the owner, 2026-11-28: «el modo avanzado no permite reversa»): the pedal slid down 45 px,
    // well within a thumb's reach, stops the car and then backs it up, its gauge showing «R»
    await lift(7); await move(8, rx, y + 45);
    const backing = await b.until("(c => c.vx * Math.cos(c.h) + c.vy * Math.sin(c.h) < -3)(window.__drift.g.car)", 8000);
    ok(backing, `${width}: the pedal slid down 45 px stops the car and backs it up (${(await car()).v.toFixed(1)} m/s)`);
    ok(await b.evaluate("document.getElementById('stage').classList.contains('dr-backing') && getComputedStyle(document.querySelector('.dr-touch--pedal'), '::after').content.includes('R')"), `${width}: backing up, the pedal shows «R»`);
    await b.shot(`reverse-${width}`);
    await move(8, rx, y); await b.until("!document.getElementById('stage').classList.contains('dr-backing')", 5000);
    await lift(8); await sleep(100);
    ok(await b.evaluate("document.querySelectorAll('.dr-touch').length === 0"), `${width}: lifting the thumbs clears their gauges`);
  } else {
    // Simple (the default): a finger held drives on by itself and slides sideways to steer
    await finger(9, lx, y); await sleep(900);
    const a = await car();
    ok(a.mode === 'play' && a.v > 3, `${width}: Simple: holding a finger drives the car on (${a.v.toFixed(1)} m/s)`);
    // The race's own sound (the redesign A5): the engine's pitch follows the revs
    ok(await b.evaluate('(s => s.hz > 55 && s.hz <= 150)(window.__drift.audio)'), `${width}: sound: the engine runs at ${await b.evaluate('Math.round(window.__drift.audio.hz)')} Hz in gear ${await b.evaluate('window.__drift.audio.gear + 1')}`);
    ok(await b.evaluate("document.querySelectorAll('.dr-touch--steer').length === 1"), `${width}: Simple: the finger's steering gauge shows`);
    await move(9, lx - 50, y); await sleep(500);
    const b1 = await car();
    ok(b1.h > a.h + 0.05, `${width}: Simple: sliding left turns left (${a.h.toFixed(2)} → ${b1.h.toFixed(2)})`);
    // A second finger held brakes (and is no handbrake: the drift is a tap)
    await finger(10, rx, y); await sleep(300);
    ok(await b.evaluate('(i => i.handbrake === false && i.brake > 0.5 && i.throttle === 0)(window.__drift.input)'), `${width}: Simple: a second finger held brakes, with no handbrake`);
    ok((await car()).v < b1.v - 1, `${width}: Simple: the second finger slows the car`);
    await lift(10);
    ok(await b.evaluate('(i => i.brake === 0 && i.throttle === 1)(window.__drift.input)'), `${width}: Simple: lifting it drives on again`);
    // A tap of it pulls the handbrake a moment after (the drift's way in)
    await b.evaluate(`(() => { const s = document.getElementById('stage');
      s.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, clientX: ${rx}, clientY: ${y}, bubbles: true, button: 0 }));
      s.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, bubbles: true })); return 1 })()`);
    ok(await b.evaluate('(i => i.handbrake === true && i.throttle === 1 && i.onPurpose === true)(window.__drift.input)'), `${width}: Simple: a tap of a second finger pulls the handbrake, on the throttle`);
    await sleep(400);
    ok(await b.evaluate('window.__drift.input.handbrake === false'), `${width}: Simple: only for a moment`);
    await lift(9);
  }
  // Back to the start line for a clean autopilot run
  await b.evaluate('window.__drift.reset(); 1');
  await b.evaluate('window.__drift.autopilot(true); 1');
  await sleep(1500);
  ok(await b.evaluate("window.__drift.g.mode === 'play' && window.__drift.g.t > 0"), `${width}: the clock runs`);
  await b.shot(`stage-${width}`);
  ok(await b.until('window.__drift.g.gate >= 1', 15000), `${width}: the first gate is passed`);
  ok(/Puerta 2 de 3/.test(await b.evaluate("document.getElementById('gate').textContent")), `${width}: the HUD counts the gates`);
  ok(await b.until("document.querySelector('#screen-result.active')", 30000), `${width}: the run reaches the result`);
  const g = JSON.parse(await b.evaluate('JSON.stringify({ mode: window.__drift.g.mode, gates: window.__drift.g.splits.length, t: window.__drift.g.t })'));
  ok(g.mode === 'done' && g.gates === 3, `${width}: three gates and the finish (${g.gates}, ${g.mode})`);
  ok(/^\d:\d\d\.\d{3}$/.test(await b.evaluate("document.getElementById('result-time').textContent")), `${width}: the result shows the time as m:ss.mmm`);
  ok(await b.evaluate("!!document.querySelector('#fin-salidas a[href$=\"labs/\"]')"), `${width}: the result goes back to the lab (C-19)`);
  ok(await b.evaluate('!!document.getElementById("btn-share") && !!document.getElementById("btn-again")'), `${width}: the result offers to play again and to share`);
  ok(await b.evaluate('document.documentElement.scrollWidth <= innerWidth'), `${width}: no sideways scroll`);
  await b.shot(`result-${width}`);
  ok(!b.errors.length, `${width}: no console errors` + (b.errors.length ? ': ' + b.errors[0].slice(0, 160) : ''));

  if (width === 375) {
    // Paused when hidden, and a reload offers to continue the run
    await b.evaluate("document.getElementById('btn-again').click(); 1");
    ok(await b.until("!document.getElementById('cuenta') && window.__drift.S.live", 7000), `${width}: «Jugar otra vez» starts a new run`);
    await b.evaluate("document.getElementById('btn-pause').click(); 1");
    ok(await b.evaluate("!document.getElementById('pause').hidden && window.__drift.S.paused"), `${width}: ⏸ pauses the run`);
    const t = await b.evaluate('window.__drift.g.t'); await sleep(500);
    ok(await b.evaluate('window.__drift.g.t') === t, `${width}: the clock stops while paused`);
    await b.shot(`pause-${width}`);
    // The pause leads out: back to the cover, which offers to continue the run
    await b.evaluate("document.getElementById('btn-leave').click(); 1");
    ok(await b.until("document.querySelector('#screen-intro.active') && document.querySelector('#resume-slot .btn')", 2000), `${width}: the pause's «Volver» goes to the cover, which offers to continue`);
    await b.evaluate("document.getElementById('btn-play').click(); 1");
    await b.until("window.__drift.S.live", 7000);
    await b.evaluate('window.__drift.pause(); 1');
    ok(await b.evaluate("!document.getElementById('pause').hidden && window.__drift.S.paused"), `${width}: hiding the page pauses the run`);
    await b.go(URL);
    ok(await b.until("document.querySelector('#resume-slot .btn')", 2500), `${width}: after a reload the cover offers to continue`);
    await b.evaluate("document.getElementById('btn-resume').click(); 1");
    ok(await b.until("document.querySelector('#screen-play.active')", 2000), `${width}: «Continuar» goes back to the stage`);
    // Crashes: a tree put just ahead and the car sent into it; it dents the car and the run goes on
    ok(await b.until("!document.getElementById('cuenta') && window.__drift.S.live", 7000), `${width}: the resumed run is live`);
    const into = `(() => { const g = window.__drift.g, c = g.car, k = Math.cos(c.h), s = Math.sin(c.h);
      g.mode = 'play'; g.hitCool = 0; g.track.solids = [{ x: c.x + k * 3.2, y: c.y + s * 3.2, r: 0.8 }]; c.vx = k * 14; c.vy = s * 14; return 1 })()`;
    await b.evaluate(into); await sleep(300);
    ok(await b.evaluate('window.__drift.g.car.hits.length >= 1 && !!document.querySelector(".dr-hit")'), `${width}: a crash into a tree leaves a dent and «💥» rises`);
    ok(await b.evaluate("window.__drift.g.mode === 'play' && !document.getElementById('lives')"), `${width}: the run goes on, and there are no lives to count`);
    await b.shot(`crash-${width}`);

    // The default view (the redesign, 2026-11-28): 3D from behind the car, with no choice on the cover
    await b.go(URL);
    await b.evaluate("localStorage.clear(); 1");
    await b.go(URL);
    ok(await b.evaluate("!document.getElementById('scene-pick')"), `${width}: the cover offers no 2D/3D choice: 3D is the game`);
    ok(/Simple/.test(await b.evaluate("document.getElementById('how').children[1].textContent")), `${width}: 3D: the rules explain Simple, the default`);
    await b.shot(`cover-3d-${width}`);
    await b.evaluate("document.getElementById('btn-play').click(); 1");
    ok(await b.until("document.querySelector('#screen-play.active') && window.__drift.S.live", 3000), `${width}: 3D: «Jugar» opens the stage`);
    const webgl = await b.evaluate("!!document.createElement('canvas').getContext('webgl')");
    ok(await b.evaluate('window.__drift.scene') === (webgl ? '3d' : '2d'), `${width}: 3D: the stage is drawn from behind the car (${webgl ? 'WebGL' : 'no WebGL here: 2D'})`);
    ok(await b.evaluate("document.getElementById('hint').dataset.scheme") === 'simple', `${width}: 3D: Simple by default`);
    // The redesign, A1: the stage fills the screen
    // (the layout viewport, which a fixed stage fills: innerHeight may count a browser bar's room)
    ok(await b.evaluate("(r => Math.abs(r.top) < 1 && Math.abs(r.height - document.documentElement.clientHeight) < 1 && Math.abs(r.width - document.documentElement.clientWidth) < 1)(document.getElementById('stage').getBoundingClientRect())"), `${width}: the stage fills the screen while racing`);

    ok(await b.evaluate('window.__drift.tuning.accel') === 18, `${width}: 3D: it accelerates with its own value (18)`);
    await b.evaluate('window.__drift.autopilot(true); 1');
    ok(await b.until('window.__drift.g.gate >= 1', 15000), `${width}: 3D: the car drives through the first gate`);
    await b.evaluate(into); await sleep(400);
    ok(await b.evaluate('window.__drift.g.car.hits.length >= 1'), `${width}: 3D: a crash dents the car here too`);
    await b.shot(`stage-3d-${width}`);
    await b.evaluate('window.__drift.g.track.solids = []; window.__drift.drive(); 1');
    ok(await b.until("document.querySelector('#screen-result.active')", 5000), `${width}: 3D: the run reaches the result`);
    // The 2D fallback, as the lab's panel saves it
    // (a save from before Simple, v 3, held the old defaults: it takes Simple once)
    await b.evaluate(`localStorage.setItem('juegos-de-salon:drift:tuning', JSON.stringify({ v: 3, tuning: {}, view: { scene: '2d', scheme: 'wheel' } })); 1`);
    await b.go(URL);
    await b.evaluate("document.getElementById('btn-play').click(); 1");
    ok(await b.until("document.querySelector('#screen-play.active') && window.__drift.scene === '2d'", 3000), `${width}: the 2D fallback draws the stage from above`);
    ok(await b.evaluate("window.__drift.tuning.accel === 10 && document.getElementById('hint').dataset.scheme === 'simple'"), `${width}: 2D keeps its own values; a save from before Simple takes it`);
    ok(!b.errors.length, `${width}: 3D: no console errors` + (b.errors.length ? ': ' + b.errors[0].slice(0, 160) : ''));
  }
  // The ghost (ghost.js), on this week's circuit (the test stage never has one): a record kept on the
  // phone races the run, the HUD shows the gap to it, the result shows the record
  await b.go(SITE + '/labs/drift/?x');
  const made = await b.evaluate(`(async () => {
    localStorage.clear(); sessionStorage.clear();
    const E = await import('/labs/drift/engine.js'), T = await import('/labs/drift/tracks.js'), Gh = await import('/labs/drift/ghost.js');
    const track = E.buildTrack(T.TRACKS[T.circuitFor(Date.now())]), g = E.newGame({ track, mode: 'play' }), rec = Gh.recorder();
    for (let i = 0; i < 120 * 400 && g.mode !== 'done'; i++) { E.step(g, E.autopilot(g)); rec.add(g); }
    const gh = rec.ghost(g);
    return !!gh && Gh.keep(gh) && gh.time;
  })()`);
  ok(made > 0, `${width}: ghost: an autopilot race is kept as the circuit's record`);
  await b.go(SITE + '/labs/drift/?x');
  await b.evaluate("document.getElementById('btn-play').click(); 1");
  ok(await b.until("document.querySelector('#screen-play.active') && window.__drift.S.live", 3000), `${width}: ghost: the stage opens`);
  await b.evaluate('window.__drift.autopilot(true); window.__drift.g.mode = "play"; 1');
  ok(await b.until("!document.getElementById('ghost-gap').hidden", 8000), `${width}: ghost: the HUD shows the gap to it`);
  ok(/^👻 [+−-]\d+[.,]\d s$/.test(await b.evaluate("document.getElementById('ghost-gap').textContent")), `${width}: ghost: the gap reads «👻 ±n,n s»`);
  await b.shot(`ghost-${width}`);
  // Three laps (the redesign A4): the HUD counts them; a gate shows the split against the ghost
  ok(/^Vuelta 1 de 3$/.test(await b.evaluate("document.getElementById('gate').textContent")), `${width}: laps: the HUD reads «Vuelta 1 de 3»`);
  ok(await b.until("!!document.querySelector('.dr-flash')", 15000), `${width}: laps: a gate flashes the split against the ghost («${await b.evaluate("document.querySelector('.dr-flash')?.textContent || ''")}»)`);
  // The drift's charge (the redesign, A2): the gauge shows how far it has gone, and lights with the turbo
  // (the run held still meanwhile, so the engine does not fire or drop the charge set here)
  await b.evaluate('(g => { window.__drift.S.paused = true; g.drift = 1.2; g.driftLevel = 2; return 1 })(window.__drift.g)'); await sleep(200);
  ok(await b.evaluate("!document.getElementById('turbo').hidden && document.getElementById('turbo').classList.contains('dr-turbo--ready')"), `${width}: drifting, the turbo gauge shows its charge`);
  await b.shot(`turbo-${width}`);
  await b.evaluate('(g => { g.drift = 0; g.driftLevel = 0; g.boost = 0.8; g.boostLevel = 2; return 1 })(window.__drift.g)');
  ok(await b.until("document.getElementById('turbo').classList.contains('dr-turbo--on')", 2000), `${width}: the turbo lights the gauge while it burns (${await b.evaluate("JSON.stringify({ mode: window.__drift.g.mode, boost: window.__drift.g.boost, cls: document.getElementById('turbo').className, hidden: document.getElementById('turbo').hidden })")})`);
  await b.evaluate('window.__drift.S.paused = false; 1');
  // The pace notes (the redesign, A1): the next bend's direction and grade, before it comes
  ok(await b.until("!document.getElementById('note').hidden && /izquierda|derecha/.test(document.getElementById('note').getAttribute('aria-label'))", 12000), `${width}: a pace note reads the next bend («${await b.evaluate("document.getElementById('note').getAttribute('aria-label')")}»)`);
  ok(await b.evaluate("document.querySelectorAll('#note svg path').length >= 2"), `${width}: the note draws its arrow`);
  await b.shot(`note-${width}`);
  await b.evaluate('window.__drift.g.track.solids = []; window.__drift.drive(); 1');
  ok(await b.until("document.querySelector('#screen-result.active')", 8000), `${width}: ghost: the run reaches the result`);
  ok(await b.evaluate('(g => g.lapTimes.length === 3 && g.lap === 2 && g.lapTimes.every(t => t > 15000))(window.__drift.g)'), `${width}: laps: three laps, each timed (${await b.evaluate('JSON.stringify(window.__drift.g.lapTimes)')})`);
  ok(/^👻 Tu récord: \d:\d\d\.\d{3}\.$/.test(await b.evaluate("document.getElementById('result-ghost').hidden ? '' : document.getElementById('result-ghost').textContent")), `${width}: ghost: the result shows the standing record (the autopilot's run is never one)`);
  // The result's laps, score and squares (the redesign A6): against the record, a run like it is all green
  ok(/^V1 \d\d?\.\d{3} · V2 \d\d?\.\d{3} · V3 \d\d?\.\d{3}$/.test(await b.evaluate("document.getElementById('result-laps').textContent")), `${width}: result: the three laps («${await b.evaluate("document.getElementById('result-laps').textContent")}»)`);
  ok(await b.evaluate("document.querySelectorAll('#result-laps .dr-lap--best').length === 1"), `${width}: result: the best lap in gold`);
  ok(/^🎯 Puntaje: \d{1,3} de 100$/.test(await b.evaluate("document.getElementById('result-score').hidden ? '' : document.getElementById('result-score').textContent")), `${width}: result: ${await b.evaluate("document.getElementById('result-score').textContent")}`);
  ok(await b.evaluate("/^Cada tramo contra tu récord:$/.test(document.querySelector('#result-sectors .muted')?.textContent) && /^[🟩🟨🟥]+\\n[🟩🟨🟥]+\\n[🟩🟨🟥]+$/u.test(document.querySelector('.dr-squares').textContent)"), `${width}: result: one line of squares per lap, against the record («${await b.evaluate("document.querySelector('.dr-squares')?.textContent.replace(/\\n/g, ' / ') || ''")}»)`);
  ok(await b.evaluate('document.documentElement.scrollWidth <= innerWidth'), `${width}: ghost: no sideways scroll`);
  await b.shot(`result-ghost-${width}`);
  ok(!b.errors.length, `${width}: ghost: no console errors` + (b.errors.length ? ': ' + b.errors[0].slice(0, 160) : ''));
  b.close();
}
process.exit(failures ? 1 : 0);
