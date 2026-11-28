/**
 * Drift's sound (audio.js, the redesign A5), in node: the engine's revs through the gears.
 *   node public/labs/drift/audio.test.mjs
 */
import assert from 'node:assert/strict';
import { revs, pitchOf, GEARS, IDLE_HZ, TOP_HZ } from './audio.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const TOP = 53;

ok('the gears go up with the speed, from the first at a standstill to the last at the top and past it', () => {
  assert.deepEqual(revs(0, TOP), { gear: 0, rev: 0 });
  let last = 0;
  for (let v = 0; v <= TOP * 1.3; v += 0.5) { const { gear } = revs(v, TOP); assert.ok(gear >= last, `${v} m/s`); last = gear; }
  assert.equal(last, GEARS.length - 1);
  assert.equal(revs(TOP * 1.25, TOP).gear, GEARS.length - 1, 'the turbo stays in top gear');
});

ok('the revs climb through a gear and drop at the change, never to idle', () => {
  const below = revs(TOP * GEARS[1] - 0.01, TOP), above = revs(TOP * GEARS[1] + 0.01, TOP);
  assert.ok(below.rev > 0.95, `near the top of the 2nd: ${below.rev}`);
  assert.equal(above.gear, below.gear + 1);
  assert.ok(above.rev >= 0.35 && above.rev < 0.4, `the 3rd starts a third up: ${above.rev}`);
  for (let v = 0; v <= TOP * 1.3; v += 0.5) { const { rev } = revs(v, TOP); assert.ok(rev >= 0 && rev <= 1); }
});

ok('the pitch runs from idle to the top of the revs', () => {
  assert.equal(pitchOf(0), IDLE_HZ); assert.equal(pitchOf(1), TOP_HZ);
  assert.ok(pitchOf(0.5) > IDLE_HZ && pitchOf(0.5) < TOP_HZ);
});

console.log(`\n${n} tests, all green`);
