/**
 * Drift: the race's own sound (the redesign A5), all synthesised with Web Audio: no file to load.
 *
 *   engine   two detuned oscillators (a saw and a square an octave down) through a low-pass filter:
 *            their pitch follows the revs, which climb through each gear and drop at the change
 *            (`revs`, GEARS); the throttle opens the filter and lifts the level
 *   skid     noise through a band-pass, as loud as the tyres slide (`car.slip`), louder in a drift
 *   gravel   noise through a low-pass, as loud as the car is fast on gravel or off the road
 *   crowd    noise through a band-pass, swelling as the car passes a grandstand or a crowd of fans
 *   events   the turbo (a rising whoosh), a drift level reached (a blip, higher each level), a
 *            landing (a thump), a crash (a crunch)
 *
 * It follows the site's sound switch (sound.js `isMuted`, read every frame) and is silent while the run
 * is paused or off screen. It has its own AudioContext, made at the first touch (a phone only lets one
 * start from a gesture), so nothing here changes the site's other sounds.
 *
 *   revs(speed, top) → { gear, rev }            pure: the gear (0…) and how far up it (0…1)
 *   raceAudio()      → { wake(), update(g, crowds), event(e), quiet(), stop(), state }
 */
import { isMuted } from '../../assets/js/sound.js';
import { topOf } from './engine.js';

/** The gears: where each tops out, as a share of the top speed (the last runs to the top and past it on the turbo). */
export const GEARS = [0.16, 0.3, 0.46, 0.63, 0.81, 1.3];
/** The engine's pitch (Hz) at the bottom and the top of a gear's revs. */
export const IDLE_HZ = 55, TOP_HZ = 150;
/** How near (m) a crowd is heard, and its loudest. */
const CROWD_NEAR = 70;

/** The gear and how far up its revs the car is, at `speed` m/s against a top speed `top`. */
export function revs(speed, top) {
  const u = Math.max(0, speed) / Math.max(1, top);
  let gear = GEARS.findIndex(g => u < g);
  if (gear < 0) gear = GEARS.length - 1;
  const lo = gear ? GEARS[gear - 1] : 0, hi = GEARS[gear];
  // A gear above the first starts a third of the way up its revs (the change drops them, not to idle)
  const rev = Math.min(1, (u - lo) / (hi - lo));
  return { gear, rev: gear ? 0.35 + 0.65 * rev : rev };
}

/** The engine's pitch (Hz) for revs 0…1. */
export const pitchOf = rev => IDLE_HZ + (TOP_HZ - IDLE_HZ) * rev;

export function raceAudio() {
  let c = null, out = null, nodes = null, noiseBuf = null;
  const state = { running: false, hz: 0, gear: 0, skid: 0, gravel: 0, crowd: 0 };

  const loop = (filter, freq, q) => {
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = filter; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(out); src.start();
    return { f, g };
  };

  /** Made, or woken, at a touch: a phone starts audio only from a gesture. */
  function wake() {
    if (isMuted()) return;
    try {
      if (!c) {
        c = new (window.AudioContext || window.webkitAudioContext)();
        out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination);
        noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        // The engine
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 4;
        const eg = c.createGain(); eg.gain.value = 0;
        const saw = c.createOscillator(); saw.type = 'sawtooth';
        const sq = c.createOscillator(); sq.type = 'square';
        const sqg = c.createGain(); sqg.gain.value = 0.5;
        saw.connect(lp); sq.connect(sqg).connect(lp); lp.connect(eg).connect(out);
        saw.start(); sq.start();
        nodes = { saw, sq, lp, eg, skid: loop('bandpass', 1500, 2.5), gravel: loop('lowpass', 500, 0.7), crowd: loop('bandpass', 900, 0.8) };
      }
      if (c.state !== 'running') c.resume().catch(() => {});
    } catch (_) { c = null; }
  }

  const set = (param, v, tc = 0.06) => param.setTargetAtTime(v, c.currentTime, tc);

  /** Every frame of a live run: the engine, the tyres and the crowds follow the car. */
  function update(g, crowds = []) {
    if (!c || !nodes) return;
    if (isMuted()) { quiet(); return; }
    if (c.state !== 'running') c.resume().catch(() => {});
    const car = g.car, top = topOf(g.track.surface);
    const { gear, rev } = revs(car.speed, top);
    const hz = pitchOf(rev), thr = car.throttle || 0;
    set(nodes.saw.frequency, hz, 0.03); set(nodes.sq.frequency, hz / 2, 0.03);
    set(nodes.lp.frequency, 350 + 1400 * (0.3 + 0.7 * thr) * (0.4 + 0.6 * rev));
    set(nodes.eg.gain, g.mode === 'ready' ? 0.06 : 0.07 + 0.1 * thr + 0.05 * rev);
    // The tyres: a slide on the road, louder drifting; gravel and grass under them
    const slip = car.surface === 'off' ? 0 : Math.min(1, Math.max(0, (car.slip || 0) - 1.5) / 6);
    const skid = car.air ? 0 : Math.max(slip, car.drifting ? 0.7 : 0);
    set(nodes.skid.g.gain, 0.16 * skid);
    set(nodes.skid.f.frequency, 1200 + 600 * Math.min(1, car.speed / 40));
    const loose = !car.air && (car.surface === 'gravel' || car.surface === 'off') ? Math.min(1, car.speed / 30) : 0;
    set(nodes.gravel.g.gain, 0.22 * loose);
    // The crowds: the nearest, louder the faster the car goes by
    let near = Infinity;
    for (const p of crowds) { const d = Math.hypot(p.x - car.x, p.y - car.y); if (d < near) near = d; }
    const crowd = near < CROWD_NEAR ? (1 - near / CROWD_NEAR) * Math.min(1, 0.4 + car.speed / 40) : 0;
    set(nodes.crowd.g.gain, 0.12 * crowd, 0.25);
    Object.assign(state, { running: c.state === 'running', hz, gear, skid, gravel: loose, crowd });
  }

  /** A sound of its own for a moment, on top. */
  function blip(freq, to, dur, gain, type = 'triangle') {
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function whoosh(from, to, dur, gain) {
    const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur + 0.05);
  }

  /** What the engine said (engine.js events). */
  function event(e) {
    if (!c || !nodes || isMuted()) return;
    if (e.type === 'turbo') { whoosh(400, 3000, 0.6, 0.35); blip(220, 660, 0.5, 0.12, 'sawtooth'); }
    else if (e.type === 'charge') blip(440 * 2 ** ((e.level - 1) * 4 / 12), 880 * 2 ** ((e.level - 1) * 4 / 12), 0.12, 0.1);
    else if (e.type === 'land' && e.t > 0.2) { blip(120, 40, 0.25, 0.4, 'sine'); whoosh(300, 120, 0.25, 0.25); }
    else if (e.type === 'crash') { whoosh(2000, 200, 0.35, 0.4); blip(90, 30, 0.3, 0.3, 'square'); }
    else if (e.type === 'animal') blip(700, 500, 0.15, 0.08);
  }

  /** Silent (paused, off screen, muted): every level to 0, the context asleep. */
  function quiet() {
    if (!c || !nodes) return;
    for (const g of [nodes.eg.gain, nodes.skid.g.gain, nodes.gravel.g.gain, nodes.crowd.g.gain]) g.setTargetAtTime(0, c.currentTime, 0.03);
    state.running = false;
  }

  /** Done with: everything stopped and the context closed. */
  function stop() {
    if (!c) return;
    quiet();
    const old = c; c = null; nodes = null;
    setTimeout(() => old.close().catch(() => {}), 200);
  }

  return { wake, update, event, quiet, stop, state };
}
