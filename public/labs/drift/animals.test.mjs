/**
 * Drift's animals and the dirt where gravel meets asphalt (the owner, 2026-11-28): two animals on every
 * circuit, the setting's kind, clear of the gates, the forks and the narrow stretch; meeting one costs a
 * fifth of the speed and no life; the same for everyone. Dirt at every change of surface, the same too.
 */
import assert from 'node:assert/strict';
import * as E from './engine.js';
import { TRACKS, STAGES } from './tracks.js';
import { KINDS, KEEP, animalAt } from './animals.js';
import { dirtMarks } from './junctions.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const built = STAGES.map(id => ({ stage: TRACKS[id], t: E.buildTrack(TRACKS[id]) }));

ok('every circuit has two animals of its setting (one on a lap of about 30 s), clear of the gates, the forks and the narrow stretch', () => {
  for (const { stage, t } of built) {
    assert.equal(t.animals.length, t.length < 1200 ? 1 : 2, t.id);
    for (const a of t.animals) {
      assert.equal(a.kind, (KINDS[t.setting] || KINDS.meadow).kind, t.id);
      assert.ok(t.gates.every(g => Math.abs(g.s - a.s) >= (t.length < 1200 ? 39 : 60)), `${t.id} gate`);
      assert.ok(t.branches.every(b => a.s < b.from - 50 || a.s > b.to + 50), `${t.id} fork`);
      assert.ok((stage.narrow || []).every(z => a.s < z.from || a.s > z.to), `${t.id} narrow`);
    }
  }
});

ok('the same animals for everyone: built twice, the same places', () => {
  for (const { stage, t } of built) assert.deepEqual(E.buildTrack(stage).animals, t.animals, t.id);
});

ok('meeting an animal costs a fifth of the speed and no life, and it runs off', () => {
  const { t } = built[0], a = t.animals[0];
  const g = E.newGame({ track: t }); g.mode = 'play';
  // The car just short of it, in the middle of the road, the animal already there
  const i = t.pts.findIndex(p => p.s >= a.s);
  const p = t.pts[i - 1];
  Object.assign(g.car, { x: p.x, y: p.y, h: p.h, vx: Math.cos(p.h) * 30, vy: Math.sin(p.h) * 30 });
  g.progress = p.s;
  g.critters = t.animals.map(() => ({ t0: null, hitT: null }));
  // Started long enough ago to stand mid-road now
  g.critters[0].t0 = g.t - ((a.w / 2 + a.off) / a.speed) * 1000;
  const lives = g.lives, before = Math.hypot(g.car.vx, g.car.vy);
  let met = null;
  for (let k = 0; k < 60 && !met; k++) { E.step(g, { throttle: 0 }); met = g.events.find(e => e.type === 'animal'); g.events.length = 0; }
  assert.ok(met, 'it meets the car');
  assert.ok(Math.hypot(g.car.vx, g.car.vy) < before * (KEEP + 0.05), 'slower');
  assert.equal(g.lives, lives, 'no life lost');
  const there = animalAt(a, g.critters[0], g.t + 3000);
  assert.ok(Math.abs(there.o) > a.w / 2 + 5, 'off the road a moment later');
});

ok('dirt where gravel meets asphalt, on every circuit that has both, the same for everyone', () => {
  for (const { stage, t } of built) {
    const both = new Set([...t.pts, ...t.branches.flatMap(b => b.pts)].map(p => p.sf)).size > 1;
    const marks = dirtMarks(t);
    assert.equal(marks.length > 0, both, t.id);
    assert.deepEqual(dirtMarks(E.buildTrack(stage)), marks, t.id);
  }
});

console.log(`\n${n} tests, all green`);
