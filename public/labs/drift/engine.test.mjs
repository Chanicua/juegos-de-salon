/**
 * Drift's engine, in node (C-2, C-12; docs/rally/core.md, section 13). No browser: the car, the track,
 * the gates, the clock, memory and the autopilot.
 *   node public/labs/drift/engine.test.mjs
 */
import assert from 'node:assert/strict';
import * as E from './engine.js';
import { TRACKS, STAGES, ROTATION, weekOf, circuitFor, dayOf, circuitOfDay, loadDay } from './tracks.js';
import { CIRCUITS } from './circuits.js';
import { DAILY } from './circuits-day.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const test = () => E.buildTrack(TRACKS.test);
const first = () => E.buildTrack(TRACKS[STAGES[0]]);
// (every circuit: the week's, mercer and the day's, decision 20)
const all = () => [...STAGES.map(id => TRACKS[id]), ...DAILY].map(E.buildTrack);
/** How far apart two distances are along a track (the short way round on a circuit). */
const apart = (t, a, b) => { const d = Math.abs(b - a); return t.loop ? Math.min(d, t.length - d) : d; };
const FULL = { steer: 0, throttle: 1, brake: 0, handbrake: false };
const steps = (g, input, k) => { for (let i = 0; i < k; i++) { E.step(g, typeof input === 'function' ? input(g) : input); } return g; };
/** A car on a flat, endless straight: the first stage turned into one long road. */
const straight = () => E.buildTrack({ id: 'flat', gates: 1, relief: false, pieces: [['S', 3000]] });
const drive = (track, k = 120 * 300) => { const g = E.newGame({ track }); while (g.mode !== 'done' && k--) { E.step(g, E.autopilot(g)); g.events.length = 0; } return g; };

ok('the track: starts at the origin facing north, points every 2 m, gates on the road, the last near the end', () => {
  for (const t of [test(), first()]) {
    assert.equal(t.pts[0].x, 0); assert.equal(t.pts[0].h, Math.PI / 2);
    for (let i = 1; i < t.pts.length; i++) assert.ok(Math.abs(t.pts[i].s - t.pts[i - 1].s - 2) < 0.5);
    assert.ok(t.gates.length >= 3);
    assert.ok(t.length - t.gates.at(-1).s < 12);
    for (let i = 1; i < t.gates.length; i++) assert.ok(t.gates[i].s > t.gates[i - 1].s);
  }
});

ok('every stage stays clear of itself (25 m) and the real ones have 4 or 5 gates a lap (mercer, raced once, 8 to 10)', () => {
  for (const t of Object.values(TRACKS).map(E.buildTrack)) {
    for (let i = 0; i < t.pts.length; i++) for (let j = i + 1; j < t.pts.length; j++) {
      const a = t.pts[i], b = t.pts[j];
      if (apart(t, a.s, b.s) > 80) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 25, `${t.id} comes near itself at ${a.s} m`);
    }
  }
  assert.equal(TRACKS.test.gates, 3);
  for (const id of STAGES) assert.ok(id === 'mercer' ? TRACKS[id].gates >= 8 && TRACKS[id].gates <= 10 : TRACKS[id].gates >= 4 && TRACKS[id].gates <= 5, id);
});

ok('a fork is another road: it leaves the main one and meets it again, long, apart, clear of the rest, its gates across both', () => {
  for (const t of all()) for (const b of t.branches) {
    const a0 = b.pts[0], a1 = b.pts[b.pts.length - 1], m0 = t.pts[a0.i], m1 = t.pts[a1.i];
    assert.ok(Math.hypot(a0.x - m0.x, a0.y - m0.y) < 0.5 && Math.hypot(a1.x - m1.x, a1.y - m1.y) < 0.5, 'it starts and ends on the main road');
    const far = Math.max(...b.pts.map(q => Math.hypot(q.x - t.pts[q.i].x, q.y - t.pts[q.i].y)));
    assert.ok(far >= 17.9, `it really splits (${far.toFixed(1)} m apart)`);
    assert.ok(b.to - b.from >= (t.laps > 1 ? 140 : 220) - 2 * E.SAMPLE, `long enough to be another road (${(b.to - b.from).toFixed(0)} m)`);
    assert.ok(b.pts.every(q => Math.abs(q.k) <= 1 / 24 + 1e-9), 'no bend on it under 24 m');
    for (const q of b.pts) for (const p of t.pts) {
      if (apart(t, p.s, b.from) > 40 && apart(t, p.s, b.to) > 40 && (p.s < b.from || p.s > b.to)) assert.ok(Math.hypot(q.x - p.x, q.y - p.y) >= 14, `fork ${b.n} comes near the road at ${p.s} m`);
    }
    for (const g of t.gates) if (g.s > b.from && g.s < b.to) {
      assert.ok(g.alt && g.alt.fork === b.n, `gate at ${g.s} m inside fork ${b.n} stands on the branch too`);
      assert.ok(g.s > b.from + 30 && g.s < b.to - 30, `gate at ${g.s} m not where the roads part or meet`);
    }
  }
});

ok('the road eases from one piece into the next: its curvature never jumps, a bend still turns what its pieces turn', () => {
  // Laid piece to piece, a 16 m bend into its opposite jumped 2/16 in one step; eased, a thirteenth of it at most
  for (const t of [test(), ...all()]) {
    for (let i = 1; i < t.pts.length; i++) assert.ok(Math.abs(t.pts[i].k - t.pts[i - 1].k) <= 2 / 16 / (2 * E.EASE + 1) + 1e-9, `${t.id}: the curvature jumps at ${t.pts[i].s.toFixed(0)} m`);
  }
  for (const c of all().filter(t => t.loop)) assert.ok(Math.abs(c.pts.at(-1).h - c.pts[0].h - 2 * Math.PI) < 1e-6, `${c.id} turns 360°`);
});

ok('technical stretches: every circuit has a narrow stretch, easing in and out, and a bend whose grip changes halfway round', () => {
  for (const t of all()) {
    const st = TRACKS[t.id] || DAILY.find(c => c.id === t.id);
    assert.ok(st.narrow?.length >= 1, `${t.id} has a narrow stretch`);
    for (const z of st.narrow) {
      const inside = t.pts.filter(p => p.s >= z.from && p.s <= z.to);
      assert.ok(inside.every(p => Math.abs(p.w - E.NARROW) < 0.01), `${t.id}: ${E.NARROW} m wide inside`);
      for (let i = 1; i < t.pts.length; i++) assert.ok(Math.abs(t.pts[i].w - t.pts[i - 1].w) < 0.5, `${t.id}: the width steps at ${t.pts[i].s.toFixed(0)} m`);
    }
    // A change of surface where the road is bending (|k| over 1/90 m)
    assert.ok((st.zones || []).some(z => [z.from, z.to].some(s => Math.abs(t.pts.find(p => p.s >= s)?.k || 0) > 1 / 90)), `${t.id}: the grip changes mid-bend`);
  }
});

ok('a gate inside a fork counts on the branch too', () => {
  const t = all().find(t => t.gates.some(g => g.alt)), gi = t.gates.findIndex(g => g.alt), b = t.branches[t.gates[gi].alt.fork];
  const j = b.pts.findIndex(q => q.s >= t.gates[gi].s) - 6, q = b.pts[j];
  const g = E.newGame({ track: t });
  g.mode = 'play'; g.idx = q.i; g.gate = gi;
  Object.assign(g.car, { x: q.x, y: q.y, h: q.h, px: q.x, py: q.y, vx: Math.cos(q.h) * 15, vy: Math.sin(q.h) * 15 });
  const seen = [];
  // Straight on along the branch, a second (about 15 m): through the gate's twin
  for (let i = 0; i < 120; i++) { E.step(g, { steer: 0, throttle: 0.2, brake: 0, handbrake: false }); seen.push(...g.events.map(e => e.type)); g.events.length = 0; }
  assert.ok(seen.includes('gate') && !seen.includes('miss'), seen.join(' '));
});

ok('on a fork the car on the branch is on the road, and its progress runs as on the main one', () => {
  const t = first(), b = t.branches[0], q = b.pts[Math.floor(b.pts.length / 2)];
  const g = E.newGame({ track: t });
  g.mode = 'play'; g.idx = q.i;
  Object.assign(g.car, { x: q.x, y: q.y, h: q.h, px: q.x, py: q.y, vx: Math.cos(q.h) * 10, vy: Math.sin(q.h) * 10 });
  steps(g, { ...FULL, throttle: 0.3 }, 10);
  assert.equal(g.branch, 0); assert.ok(g.onRoad, 'on the road');
  assert.ok(Math.abs(g.progress - q.s) < 4, `progress ${g.progress.toFixed(1)} against ${q.s}`);
});

ok('a boost pushes the car well past its top speed for a moment, then it comes back', () => {
  // The drift's turbo (redesign A2) gives `g.boost`; here it is given by hand at the top speed
  const g = E.newGame({ track: straight() });
  steps(g, FULL, 120 * 14);
  g.boost = 1.2;
  let best = 0;
  for (let i = 0; i < 120 * 6; i++) { E.step(g, FULL); best = Math.max(best, g.car.speed); g.events.length = 0; }
  assert.ok(best > E.TUNING.topGravel * 1.15, `peak ${best.toFixed(1)} against top ${E.TUNING.topGravel}`);
  assert.ok(g.car.speed < E.TUNING.topGravel * 1.05, `and then back near its top speed (${g.car.speed.toFixed(1)})`);
});

ok('a ramp throws the car up; it lands where it lands, unharmed, and cannot crash in the air', () => {
  const track = straight();
  track.ramps = [{ x: 0, y: 80, h: Math.PI / 2, s: 80, half: 3.1, len: 5 }];
  // A tree right where the car flies over it
  track.solids = [{ x: 0, y: 100, r: 0.6 }];
  const g = E.newGame({ track });
  const events = [];
  let top = 0;
  for (let i = 0; i < 120 * 10; i++) { E.step(g, FULL); top = Math.max(top, g.car.z); events.push(...g.events.splice(0)); }
  assert.ok(events.some(e => e.type === 'jump') && events.some(e => e.type === 'land'));
  assert.ok(top > 1, `it flew ${top.toFixed(2)} m high`);
  assert.equal(g.car.z, 0);
  assert.equal(g.car.hits.length, 0, 'no crash: not the landing, not the tree under it');
});

ok('every ramp of a circuit has a straight after it long enough to fly and land, so a jump never ends in a bend', () => {
  // Its flight (2 v² lift / gravity) at the fastest the autopilot takes it with the turbo's 25 % on top,
  // and 40 m to land and brake (the redesign A4; until then at the top speed, 155 m, which a lap of 30 s
  // hardly ever has: drift-tracks.mjs, rampRun)
  const runOf = v => 2 * (v * E.TUNING.boostTop) ** 2 * E.TUNING.rampLift / E.TUNING.gravity + 40;
  for (const t of all()) {
    if (!t.ramps.length) continue;
    const g = E.newGame({ track: t }), v = t.ramps.map(() => 0);
    for (let k = 0; k < 120 * 150 && g.mode !== 'done'; k++) {
      E.step(g, E.autopilot(g)); g.events.length = 0;
      t.ramps.forEach((r, i) => { if (Math.abs(g.progress - r.s) < 3) v[i] = Math.max(v[i], g.car.speed); });
    }
    t.ramps.forEach((r, i) => {
      const RUN = Math.round(runOf(v[i])), path = r.fork !== undefined ? t.branches[r.fork].pts : t.pts;
      const run = path.filter(q => q.s >= r.s && q.s <= r.s + RUN);
      assert.ok(v[i] > 5, `${t.id}: the autopilot takes the ramp at ${r.s}`);
      assert.ok(run.length && run[run.length - 1].s >= r.s + RUN - 2 * E.SAMPLE, `${t.id}: the road ends ${RUN} m after the ramp at ${r.s}`);
      assert.ok(run.every(q => Math.abs(q.k) <= 1 / 800), `${t.id}: a bend within ${RUN} m of the ramp at ${r.s.toFixed(0)} m (taken at ${v[i].toFixed(0)} m/s)`);
    });
  }
});

ok('boosted, the car still turns as well as at its top speed', () => {
  const turnAt = speed => { const g = E.newGame({ track: straight() }); g.mode = 'play'; g.car.vy = speed; g.boost = 1; const h0 = g.car.h; steps(g, { steer: 1, throttle: 1, brake: 0, handbrake: false }, 60); return h0 - g.car.h; };
  const top = E.TUNING.topGravel;
  assert.ok(turnAt(top * 1.6) >= turnAt(top) * 0.85, `full lock in half a second: ${turnAt(top * 1.6).toFixed(2)} rad boosted against ${turnAt(top).toFixed(2)} at top speed`);
});

ok('the clock waits for the first throttle, and counts in steps', () => {
  const g = E.newGame({ track: test() });
  steps(g, E.IDLE, 120);
  assert.equal(g.mode, 'ready'); assert.equal(g.t, 0); assert.equal(g.car.speed, 0);
  E.step(g, FULL);
  assert.equal(g.mode, 'play'); assert.equal(g.events[0].type, 'start');
  steps(g, FULL, 119);
  assert.ok(Math.abs(g.t - 1000) < 1e-6);
});

ok('the car accelerates to its top speed and no further, and stops under braking', () => {
  const g = E.newGame({ track: straight() });
  steps(g, FULL, 120 * 30);
  assert.ok(g.car.speed > E.TUNING.topGravel - 1 && g.car.speed <= E.TUNING.topGravel + 1e-6, `top ${g.car.speed}`);
  // Braking stops the car (from 30 m/s in a little over two seconds), it does not slide past zero
  let n = 0;
  while (g.car.speed > 0 && n < 120 * 4) { E.step(g, { ...FULL, throttle: 0, brake: 1 }); n++; }
  assert.equal(g.car.speed, 0);
  assert.ok(n > 120 * 1.5 && n < 120 * 3, `stopped in ${n} steps`);
});

ok('the brake held with the car stopped is reverse, up to its own top speed; the throttle stops it', () => {
  const g = E.newGame({ track: straight() });
  g.mode = 'play';
  const forward = () => g.car.vx * Math.cos(g.car.h) + g.car.vy * Math.sin(g.car.h);
  steps(g, { ...FULL, throttle: 0, brake: 1 }, 120 * 10);
  assert.ok(forward() < 0, `going backwards (${forward()})`);
  assert.ok(g.car.speed <= E.TUNING.topReverse + 1e-6 && g.car.speed > E.TUNING.topReverse * 0.5, `reverse speed ${g.car.speed}`);
  steps(g, FULL, 120 * 3);
  assert.ok(forward() > 0, 'the throttle drives it forward again');
  // Waiting at the start line, the held brake never reverses
  const w = E.newGame({ track: straight() });
  steps(w, E.IDLE, 120 * 2);
  assert.equal(w.car.speed, 0);
});

ok('a tree ahead: the car bounces off and keeps a dent at its nose; a nudge does nothing', () => {
  const track = straight();
  track.solids = [{ x: 0, y: 40, r: 1 }];
  const g = E.newGame({ track });
  for (let i = 0; i < 120 * 6 && !g.car.hits.length; i++) E.step(g, FULL);
  steps(g, E.IDLE, 120);
  assert.ok(g.car.y < 40 - 1.9, `stopped before the trunk (${g.car.y.toFixed(2)})`);
  assert.equal(g.car.hits.length, 1);
  assert.ok(g.car.hits[0].f > 1 && Math.abs(g.car.hits[0].l) < 0.5, `the dent at the nose ${JSON.stringify(g.car.hits[0])}`);
  // Pushing on at a crawl against it is a nudge, not another crash
  steps(g, { ...FULL, throttle: 0.2 }, 120 * 2);
  assert.ok(g.car.hits.length <= 2);
  // A slow touch leaves nothing
  const slow = E.newGame({ track: Object.assign(straight(), { solids: [{ x: 0, y: 4.2, r: 0.5 }] }) });
  steps(slow, { ...FULL, throttle: 0.3 }, 120 * 1);
  assert.equal(slow.car.hits.length, 0);
});

ok('crashes never end the run (no lives since the redesign): the car keeps its last dents, and a save keeps them', () => {
  const track = straight();
  track.solids = [{ x: 0, y: 40, r: 1 }];
  const g = E.newGame({ track });
  const events = [];
  for (let k = 0; k < 16; k++) {
    // Back off, then drive into it again
    steps(g, { ...FULL, throttle: 0, brake: 1 }, 120 * 2);
    steps(g, FULL, 120 * 3);
    events.push(...g.events.splice(0));
  }
  assert.ok(events.filter(e => e.type === 'crash').length >= 12, `${events.filter(e => e.type === 'crash').length} crashes`);
  assert.ok(g.mode === 'play' && !events.some(e => e.type === 'wrecked'), 'still racing');
  assert.equal(g.car.hits.length, 12, 'the last twelve dents');
  const back = E.restore(E.snapshot(g), track);
  assert.equal(back.car.hits.length, 12);
  // A run saved before the redesign drops its lives and its bonus
  const old = E.restore({ ...E.snapshot(g), lives: 3, wrecked: false, bonus: 10000, penalty: 15000, taken: [0] }, track);
  assert.ok(!('lives' in old) && !('bonus' in old) && old.penalty === 5000);
});

ok('a gentle bend at speed holds; a tight one slides', () => {
  const at = (speed, steer) => {
    const g = E.newGame({ track: straight() });
    g.mode = 'play'; g.car.vy = speed; g.car.speed = speed;
    let slip = 0;
    for (let i = 0; i < 120; i++) { E.step(g, { steer, throttle: 1, brake: 0, handbrake: false }); slip = Math.max(slip, g.car.slip); }
    return slip;
  };
  // A gentle bend: a little thumb at half the top speed (the lock grew twice at the owner's asking,
  // so a little thumb is 0.05 of it now); it still turns, and the tyres hold
  assert.ok(at(E.TUNING.topGravel * 0.5, 0.05) < 0.05, 'a gentle bend at half the top speed holds');
  const turned = (() => { const g = E.newGame({ track: straight() }); g.mode = 'play'; g.car.vy = E.TUNING.topGravel * 0.5; const h0 = g.car.h; steps(g, { steer: 0.05, throttle: 1, brake: 0, handbrake: false }, 120); return h0 - g.car.h; })();
  assert.ok(turned > 0.1, `the gentle bend turns (${turned.toFixed(2)} rad in a second)`);
  assert.ok(at(E.TUNING.topGravel * 0.8, 1) > 1, 'full lock at speed slides');
  // The handbrake loosens the rear: more slide for the same steering
  const hb = (() => { const g = E.newGame({ track: straight() }); g.mode = 'play'; g.car.vy = 18; let s = 0; for (let i = 0; i < 120; i++) { E.step(g, { steer: 0.6, throttle: 1, brake: 0, handbrake: true }); s = Math.max(s, g.car.slip); } return s; })();
  assert.ok(hb > at(18, 0.6));
});

// 0.7 s since gravel grips less and aligns slower (the owner, 2026-11-28: «aumenta lo resbaloso»)
ok('easing the steering ends a slide within about two thirds of a second', () => {
  const g = E.newGame({ track: straight() });
  g.mode = 'play'; g.car.vy = 25;
  steps(g, { steer: 1, throttle: 1, brake: 0, handbrake: false }, 60);
  assert.ok(g.car.slip > 1);
  steps(g, { steer: 0, throttle: 1, brake: 0, handbrake: false }, 84);
  assert.ok(g.car.slip < 0.2, `slip ${g.car.slip}`);
});

// The drift and its turbo (the redesign A2, docs/rally/redesign.md decision 15)
const bendTrack = () => E.buildTrack({ id: 'bend', gates: 1, relief: false, surface: 'gravel', pieces: [['S', 120], ['L', 50, 300], ['S', 400]] });
/** Into the bend at a drifting pace: a flick of the handbrake as it starts, then the wheel the autopilot's and the throttle held under 26 m/s; `until(g)` stops it. */
const driftInto = (until, { flick = 0.15, after = null } = {}) => {
  const g = E.newGame({ track: bendTrack() }), ev = [];
  g.mode = 'play'; Object.assign(g.car, { vx: Math.cos(g.car.h) * 24, vy: Math.sin(g.car.h) * 24 });
  let hb = 0;
  for (let i = 0; i < 120 * 12 && !until(g); i++) {
    const a = E.autopilot(g), k = Math.abs(g.track.pts[Math.min(g.track.pts.length - 1, g.idx + 3)].k);
    if (flick && k > 1 / 80 && !hb) hb = g.t + flick * 1000;
    const pulling = hb && g.t < hb;
    E.step(g, g.car.drifting || pulling ? { steer: a.steer, throttle: g.car.speed > 26 ? 0 : 1, brake: g.car.speed > 26 ? 0.5 : 0, handbrake: pulling } : a);
    ev.push(...g.events); g.events.length = 0;
  }
  return { g, ev, types: ev.map(e => e.type) };
};

ok('the drift: a flick of the handbrake in a bend starts one, and it charges through three levels', () => {
  const { g, ev } = driftInto(g => g.driftLevel === 3);
  assert.ok(ev.some(e => e.type === 'drift' && e.dir === 1), 'a drift to the left starts');
  assert.deepEqual(ev.filter(e => e.type === 'charge').map(e => e.level), [1, 2, 3]);
  assert.ok(g.car.drifting && g.onRoad, 'still drifting, on the road');
  const deg = Math.abs(E.slideAngle(g.car)) / (Math.PI / 180);
  assert.ok(deg > 8 && deg <= E.TUNING.driftAngle + 1, `its nose leads the path (${deg.toFixed(0)}°)`);
});

ok('a drift corners tighter than the grip alone could', () => {
  const { g } = driftInto(g => g.driftLevel === 2);
  // The travel turns at up to driftGrip × the grip: over 0.3 s it turns more than gripping could at this speed
  const v = g.car.speed, th0 = Math.atan2(g.car.vy, g.car.vx), a = E.autopilot(g);
  for (let i = 0; i < 36; i++) { E.step(g, { steer: Math.min(-0.5, a.steer), throttle: 1, brake: 0, handbrake: false }); g.events.length = 0; }
  const turned = Math.atan2(g.car.vy, g.car.vx) - th0, grip = E.gripOf('gravel') / v * 0.3;
  assert.ok(turned > grip * 1.1, `turned ${turned.toFixed(3)} rad, the grip alone ${grip.toFixed(3)}`);
});

ok('the turbo: out of the drift on the throttle, the level reached fires, past the top speed; braking ends it', () => {
  const { g } = driftInto(g => g.driftLevel === 2);
  const fired = [];
  for (let i = 0; i < 120 * 1.5 && !fired.length; i++) { E.step(g, { steer: 0, throttle: 1, brake: 0, handbrake: false }); fired.push(...g.events.filter(e => e.type === 'turbo')); g.events.length = 0; }
  assert.equal(fired[0]?.level, 2, 'the second level fires');
  assert.ok(g.boost > 0 && g.boostLevel === 2 && !g.car.drifting && g.drift === 0);
  E.step(g, { steer: 0, throttle: 0, brake: 1, handbrake: false });
  assert.equal(g.boost, 0, 'braking ends it');
  // Past the top speed while it burns: on a straight, from the top speed
  const s = E.newGame({ track: straight() });
  s.mode = 'play'; s.car.vy = E.TUNING.topGravel; s.boost = 1.25; s.boostLevel = 3;
  steps(s, FULL, 120);
  assert.ok(s.car.speed > E.TUNING.topGravel * 1.1, `${s.car.speed.toFixed(1)} m/s past ${E.TUNING.topGravel}`);
});

ok('off the throttle out of the drift, the charge is lost; a crash or the reset loses it too', () => {
  const { g } = driftInto(g => g.driftLevel === 1);
  const seen = [];
  for (let i = 0; i < 120 * 1.5 && !seen.includes('lost'); i++) { E.step(g, { steer: 0, throttle: 0, brake: 0, handbrake: false }); seen.push(...g.events.map(e => e.type)); g.events.length = 0; }
  assert.ok(seen.includes('lost') && !seen.includes('turbo') && g.drift === 0);
  const r = driftInto(g => g.driftLevel === 1).g;
  E.reset(r);
  assert.ok(!r.car.drifting && r.drift === 0 && r.driftLevel === 0 && r.boost === 0);
});

ok('a gentle line never drifts: the autopilot laps a circuit with no drift', () => {
  const g = E.newGame({ track: E.buildTrack({ id: 'bend', gates: 1, relief: false, pieces: [['S', 100], ['L', 120, 90], ['S', 100], ['R', 90, 90], ['S', 200]] }) });
  const seen = [];
  steps(g, g => { const a = E.autopilot(g); seen.push(...g.events.map(e => e.type)); g.events.length = 0; return a; }, 120 * 30);
  assert.ok(!seen.includes('drift'), 'no drift');
});

ok('off the road the car is slower', () => {
  const g = E.newGame({ track: straight() });
  g.car.x = 20; g.lastRoad = 0;
  steps(g, FULL, 120 * 20);
  assert.equal(g.onRoad, false);
  assert.ok(g.car.speed <= E.TUNING.topOff + 1e-6);
});

ok('determinism: the same stage and inputs give the same state', () => {
  const a = drive(first()), b = drive(first());
  assert.deepEqual(E.snapshot(a), E.snapshot(b));
});

ok('the caller: one 1-second frame (clamped to 0.1 s ten times) and 120 steps end alike', () => {
  const a = E.newGame({ track: test() }), b = E.newGame({ track: test() });
  let acc = 0;
  for (let i = 0; i < 10; i++) acc = E.run(a, E.autopilot, 0.1, acc);
  for (let i = 0; i < 120; i++) E.run(b, E.autopilot, E.STEP);
  assert.deepEqual(E.snapshot(a), E.snapshot(b));
  // A hiccup is clamped: one 5-second frame runs 0.1 s
  const c = E.newGame({ track: test() });
  E.run(c, FULL, 5);
  assert.ok(Math.abs(c.t - 100) < 9);
});

ok('the autopilot laps the test stage in about 12 seconds, races every circuit\'s three laps in 78 to 90 s (the redesign A4), and mercer in about a minute, at its par', () => {
  const g = drive(test());
  assert.equal(g.mode, 'done'); assert.equal(g.missed, 0); assert.equal(g.splits.length, 3);
  assert.ok(g.t > 9000 && g.t < 16000, `test ${g.t}`);
  for (const id of STAGES) {
    const r = drive(E.buildTrack(TRACKS[id]));
    assert.equal(r.mode, 'done', id); assert.equal(r.missed, 0, id); assert.equal(r.splits.length, TRACKS[id].gates * (TRACKS[id].laps || 1), id);
    const [lo, hi] = id === 'mercer' ? [55000, 65000] : [78000, 90000];
    assert.ok(r.t >= lo && r.t <= hi, `${id} ${r.t}`);
    assert.ok(Math.abs(r.t - TRACKS[id].par) < 1000, `${id}: lapped in ${r.t} against its par ${TRACKS[id].par}`);
  }
});

ok('a circuit is closed: it ends where it starts, facing the same way, and its finish is the start line', () => {
  assert.ok(CIRCUITS.length >= 12);
  for (const t of all()) {
    assert.ok(t.loop, t.id);
    const a = t.pts[0], z = t.pts.at(-1);
    assert.ok(Math.hypot(a.x - z.x, a.y - z.y) < 0.05, `${t.id} closes within ${Math.hypot(a.x - z.x, a.y - z.y).toFixed(3)} m`);
    assert.ok(Math.abs(Math.cos(z.h - a.h) - 1) < 1e-9, `${t.id} ends facing the start`);
    assert.ok(Math.hypot(t.gates.at(-1).x - a.x, t.gates.at(-1).y - a.y) < 0.05, `${t.id}: the finish is the start line`);
    assert.equal(a.k, 0, `${t.id} starts on a straight`);
    if (t.id !== 'mercer') assert.ok(t.gates.length >= 4 && t.gates.length <= 5 && t.laps === 3, `${t.id}: 4 or 5 gates a lap, three laps`);
    assert.ok(t.pts.every(p => !p.k || 1 / Math.abs(p.k) >= 16 - 1e-9), `${t.id}: no bend under 16 m`);
    assert.ok(t.ramps.length >= 1 || t.branches.length >= 1, `${t.id} has a ramp or a fork`);
    for (const f of t.ramps) assert.ok(t.gates.every(g => apart(t, g.s, f.s) >= 25), `${t.id}: a ramp 25 m from every gate`);
  }
});

ok('the Mercer Island circuit is closed, offered in the panel and kept out of the weekly rotation', () => {
  const t = E.buildTrack(TRACKS.mercer), a = t.pts[0], b = t.pts.at(-1);
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 0.5);
  assert.ok(STAGES.includes('mercer') && !ROTATION.includes('mercer'));
  assert.ok(TRACKS.mercer.par >= 55000 && TRACKS.mercer.par <= 65000);
});

ok('one circuit a day for everyone (decision 20): the day pool in turn, from midnight in the Rankings zone, loaded only when asked', async () => {
  const sun = Date.UTC(2026, 10, 30, 2, 59), mon = Date.UTC(2026, 10, 30, 3, 1);
  assert.equal(dayOf(mon) - dayOf(sun), 1);
  assert.equal(circuitOfDay(mon, DAILY), circuitOfDay(mon + 20 * 36e5, DAILY));
  const seen = new Set();
  for (let d = 0; d < DAILY.length; d++) seen.add(circuitOfDay(mon + d * 864e5, DAILY));
  assert.equal(seen.size, DAILY.length, 'every circuit once in as many days');
  assert.ok(DAILY.length >= 28 && DAILY.every(c => c.id.startsWith('d') && !ROTATION.includes(c.id)));
  assert.ok(!TRACKS[DAILY[0].id], 'not in TRACKS until loaded');
  const id = await loadDay(mon);
  assert.equal(id, circuitOfDay(mon, DAILY)); assert.ok(TRACKS[id]);
});

ok('one circuit a week for everyone: weeks start on Monday at midnight in the Rankings\' zone, the pool in turn', () => {
  // Sunday 23:59 and Monday 00:01 in Chile (UTC-3 in November)
  const sun = Date.UTC(2026, 10, 30, 2, 59), mon = Date.UTC(2026, 10, 30, 3, 1);
  assert.equal(weekOf(mon) - weekOf(sun), 1);
  assert.equal(weekOf(mon), weekOf(mon + 6 * 864e5 + 20 * 36e5));
  // Across a year's end the count goes on
  assert.equal(weekOf(Date.UTC(2027, 0, 4, 12)) - weekOf(Date.UTC(2026, 11, 28, 12)), 1);
  const seen = new Set();
  for (let w = 0; w < ROTATION.length; w++) seen.add(circuitFor(mon + w * 7 * 864e5));
  assert.equal(seen.size, ROTATION.length, 'every circuit once in as many weeks');
  assert.equal(circuitFor(mon), circuitFor(mon + 3 * 864e5));
});

ok('surfaces: a stage changes surface along its zones, a fork has its own or the main road\'s, and the car reads the one under it', () => {
  const id = STAGES.find(i => TRACKS[i].zones), t = E.buildTrack(TRACKS[id]);
  const z = TRACKS[id].zones[0];
  for (const p of t.pts) assert.equal(p.sf, p.s >= z.from && p.s < z.to ? 'asphalt' : 'gravel', `${p.s} m`);
  for (const b of t.branches) for (const q of b.pts) assert.equal(q.sf, b.f.surface || t.pts[q.i].sf);
  // Driven by the autopilot: on asphalt before the change, on gravel after it (just past the line the
  // progress reads the next lap's, on the gravel before the zone)
  const g = E.newGame({ track: t }); let before = null, after = null;
  while (g.mode !== 'done') { E.step(g, E.autopilot(g)); g.events.length = 0; if (g.onRoad) { if (g.progress < z.to - 20 && g.progress > z.from - 60) before = g.car.surface; else if (g.progress > z.to + 20) after = g.car.surface; } }
  assert.equal(before, 'asphalt'); assert.equal(after, 'gravel');
});

ok('laps (the redesign A4): a circuit raced three times passes its gates each lap, times each lap, and only the last finish ends it', () => {
  const def = TRACKS[ROTATION[0]], t = E.buildTrack({ ...def, laps: 3 }), n = t.gates.length;
  assert.equal(t.laps, 3);
  const g = E.newGame({ track: t }), seen = [];
  while (g.mode !== 'done' && g.t < 400000) { E.step(g, E.autopilot(g)); seen.push(...g.events); g.events.length = 0; }
  assert.equal(g.mode, 'done');
  const laps = seen.filter(e => e.type === 'lap');
  assert.deepEqual(laps.map(e => e.lap), [0, 1, 2]);
  assert.equal(seen.filter(e => e.type === 'gate').length, 3 * n, 'every gate, every lap');
  assert.equal(seen.filter(e => e.type === 'finish').length, 1);
  assert.equal(g.missed, 0);
  assert.equal(g.lapTimes.reduce((a, b) => a + b, 0), Math.round(g.t), 'the laps add up to the clock');
  // A flying lap is quicker than the first, from a standing start
  assert.ok(Math.min(g.lapTimes[1], g.lapTimes[2]) < g.lapTimes[0]);
  assert.equal(E.bestLap(g), Math.min(...g.lapTimes));
  // A stage that is not a circuit is raced once
  assert.equal(E.buildTrack({ ...TRACKS.test, laps: 3 }).laps, 1);
});

ok('gates: a clean pass gives a split; the finish stops the clock with a finish event', () => {
  const g = E.newGame({ track: test() });
  const seen = [];
  while (g.mode !== 'done') { E.step(g, E.autopilot(g)); seen.push(...g.events.map(e => e.type)); g.events.length = 0; }
  assert.deepEqual(seen.filter(x => x === 'gate').length, 3);
  assert.equal(seen.at(-1), 'finish');
  const t = g.t;
  steps(g, FULL, 120);
  assert.equal(g.t, t);
  assert.equal(E.total(g), Math.round(t));
});

ok('gates: driving through one backwards does not count', () => {
  const t = test(), gate = t.gates[0];
  const g = E.newGame({ track: t });
  g.mode = 'play';
  // Just past the gate, facing back down the road, rolling backwards through it
  Object.assign(g.car, { x: gate.x + Math.cos(gate.h) * 3, y: gate.y + Math.sin(gate.h) * 3, h: gate.h + Math.PI });
  g.idx = gate.i;
  g.car.vx = -Math.cos(gate.h) * 10; g.car.vy = -Math.sin(gate.h) * 10;
  steps(g, { steer: 0, throttle: 0, brake: 0, handbrake: false }, 60);
  assert.equal(g.gate, 0);
  assert.equal(g.splits.length, 0);
});

ok('gates: a miss costs its penalty and the run moves on to the next gate', () => {
  const t = test(), gate = t.gates[0];
  const g = E.newGame({ track: t });
  g.mode = 'play';
  // Beside the gate, outside its posts, driving on past it
  const lx = -Math.sin(gate.h), ly = Math.cos(gate.h);
  Object.assign(g.car, { x: gate.x - Math.cos(gate.h) * 6 + lx * 9, y: gate.y - Math.sin(gate.h) * 6 + ly * 9, h: gate.h });
  g.car.vx = Math.cos(gate.h) * 15; g.car.vy = Math.sin(gate.h) * 15;
  g.idx = gate.i - 3;
  const evs = [];
  for (let i = 0; i < 240; i++) { E.step(g, { steer: 0, throttle: 0, brake: 0, handbrake: false }); evs.push(...g.events.map(e => e.type)); g.events.length = 0; }
  assert.ok(evs.includes('miss'));
  assert.equal(g.gate, 1); assert.equal(g.missed, 1);
  assert.equal(g.penalty, E.TUNING.missPenalty);
  assert.deepEqual(g.splits, [null]);
});

ok('reset: back on the road, stopped, facing forward, with its penalty; offered after 3 s off the road', () => {
  const t = first();
  const g = E.newGame({ track: t });
  steps(g, E.autopilot, 120 * 5);
  // Turn hard off the road and keep going
  steps(g, { steer: 1, throttle: 1, brake: 0, handbrake: false }, 120 * 2);
  steps(g, FULL, 120 * 5);
  assert.equal(g.onRoad, false);
  assert.ok(E.needsReset(g));
  const before = g.penalty;
  E.reset(g);
  const p = t.pts[g.lastRoad];
  assert.equal(g.car.x, p.x); assert.equal(g.car.h, p.h); assert.equal(g.car.speed, 0);
  assert.equal(g.penalty - before, E.TUNING.resetPenalty);
  assert.ok(!E.needsReset(g));
  assert.ok(g.events.some(e => e.type === 'reset'));
});

ok('snapshot then restore continues to the same result as a run never stopped', () => {
  const a = E.newGame({ track: first() });
  steps(a, E.autopilot, 120 * 20);
  const saved = JSON.stringify(E.snapshot(a));
  const b = E.restore(JSON.parse(saved), first());
  a.events.length = 0;
  for (const g of [a, b]) while (g.mode !== 'done') { E.step(g, E.autopilot(g)); g.events.length = 0; }
  assert.deepEqual(E.snapshot(a), E.snapshot(b));
});

ok('the clock reads m:ss.mmm', () => {
  assert.equal(E.clock(0), '0:00.000');
  assert.equal(E.clock(73592), '1:13.592');
  assert.equal(E.clock(600000 + 5007), '10:05.007');
});

ok('the engine never reads a clock, a random number or the page', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('./engine.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  for (const word of ['Math.random', 'performance', 'Date', 'document', 'window', 'canvas']) assert.ok(!src.includes(word), word);
});

console.log(`\n${n} tests, all green`);
