/**
 * Drift's finish (the owner, 2026-11-28: «que el auto pare junto a un grupo de gente técnica, como un
 * hangar de pits»; «una persona moviendo una bandera»): every circuit has its pits past the line and a
 * flag marshal before it, clear of the road; after the autopilot's lap the pits' driver stops the car in
 * the box beside the crew, on the road, unharmed, within a few seconds; the run's result is unchanged.
 */
import assert from 'node:assert/strict';
import * as E from './engine.js';
import { TRACKS, STAGES } from './tracks.js';
import { scenery, solids } from './scenery.js';
import { park, parked } from './finale.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const circuits = STAGES.map(id => { const t = E.buildTrack(TRACKS[id]), land = scenery(t, t.setting); t.solids = solids(land); return { t, land }; });

ok('every circuit has its pits past the line and a flag marshal before it, off the road', () => {
  for (const { t, land: { pit, marshal } } of circuits) {
    assert.ok(pit && marshal, t.id);
    assert.ok(pit.s > 80 && pit.s < 200, `${t.id}: the pits ${pit.s} m past the line`);
    const fromRoad = q => Math.min(...t.pts.map(p => Math.hypot(p.x - q.x, p.y - q.y) - p.w / 2));
    assert.ok(fromRoad(pit) > pit.dep / 2 + 3, `${t.id}: the hangar on the road`);
    assert.ok(pit.crew.every(c => fromRoad(c) > 1), `${t.id}: the crew on the road`);
    assert.ok(fromRoad(pit.stop) < -1, `${t.id}: the stop off the road`);
    assert.ok(fromRoad(marshal) > 1.5, `${t.id}: the marshal on the road`);
  }
});

ok('after the finish the car stops in the pits\' box, unharmed, within 8 s, and the result stands', () => {
  for (const { t, land: { pit } } of circuits) {
    const g = E.newGame({ track: t });
    while (g.mode !== 'done') { E.step(g, E.autopilot(g)); g.events.length = 0; if (E.needsReset(g)) E.reset(g); }
    const total = E.total(g), hits = g.car.hits.length;
    let k = 0;
    for (; k < 120 * 8 && !parked(g, pit); k++) { E.step(g, park(g, pit)); g.events.length = 0; }
    assert.ok(parked(g, pit), `${t.id}: still rolling after 8 s`);
    assert.ok(Math.hypot(g.car.x - pit.stop.x, g.car.y - pit.stop.y) < 2, `${t.id}: ${Math.hypot(g.car.x - pit.stop.x, g.car.y - pit.stop.y).toFixed(1)} m from the box`);
    assert.equal(g.car.hits.length, hits, `${t.id}: a crash on the way in`);
    assert.equal(E.total(g), total, `${t.id}: the time changed`);
  }
});

ok('without the pits\' driver the car brakes to a stop as before', () => {
  const { t } = circuits[0], g = E.newGame({ track: t });
  while (g.mode !== 'done') { E.step(g, E.autopilot(g)); g.events.length = 0; if (E.needsReset(g)) E.reset(g); }
  for (let k = 0; k < 120 * 10; k++) { E.step(g, { throttle: 1, steer: 1 }); g.events.length = 0; }
  assert.ok(g.car.speed < 0.5);
});

console.log(`\n${n} tests, all green`);
