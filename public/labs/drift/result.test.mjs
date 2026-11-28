/**
 * Drift's result (result.js, the redesign A6), in node: the score against par and the squares per stretch.
 *   node public/labs/drift/result.test.mjs
 */
import assert from 'node:assert/strict';
import { scoreOf, sectors, squares, CLOSE_MS } from './result.js';
import * as E from './engine.js';
import { TRACKS } from './tracks.js';
import { recorder } from './ghost.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };

ok('the score: 100 at gold or under, 70 at bronze, down to 0 and never under', () => {
  const m = { gold: 80000, silver: 85000, bronze: 90000 };
  assert.equal(scoreOf(70000, m), 100);
  assert.equal(scoreOf(80000, m), 100);
  assert.equal(scoreOf(85000, m), 85);
  assert.equal(scoreOf(90000, m), 70);
  assert.equal(scoreOf(400000, m), 0);
  assert.equal(scoreOf(80000, null), null);
  let last = 100;
  for (let t = 80000; t < 130000; t += 500) { const s = scoreOf(t, m); assert.ok(s <= last); last = s; }
});

// A circuit raced by the autopilot, recorded as a ghost
const track = E.buildTrack(Object.values(TRACKS).find(t => t.loop));
const g = E.newGame({ track, mode: 'play' }), rec = recorder();
for (let i = 0; i < 120 * 400 && g.mode !== 'done'; i++) { E.step(g, E.autopilot(g)); rec.add(g); }
const ghost = rec.ghost(g);

ok('a run against its own ghost: every stretch green, one line per lap', () => {
  assert.equal(g.mode, 'done');
  const marks = sectors(track, g.splits, ghost);
  assert.equal(marks.length, track.laps);
  marks.forEach(lap => assert.equal(lap.length, track.gates.length));
  assert.ok(marks.flat().every(m => m === 'ahead'), JSON.stringify(marks));
  assert.equal(squares(marks).split('\n').length, track.laps);
  assert.match(squares(marks), /^(🟩+\n){2}🟩+$/u);
});

ok('a stretch lost: yellow when close, red when not, and the next stretches green again', () => {
  const k = 3, late = d => g.splits.map((t, i) => (i >= k ? t + d : t));
  assert.equal(sectors(track, late(CLOSE_MS / 2), ghost).flat()[k], 'close');
  const marks = sectors(track, late(CLOSE_MS * 3), ghost).flat();
  assert.equal(marks[k], 'behind');
  assert.ok(marks.slice(k + 1).every(m => m === 'ahead'));
});

ok('a missed gate is red; no ghost, no squares', () => {
  const s = [...g.splits]; s[2] = null;
  assert.equal(sectors(track, s, ghost).flat()[2], 'miss');
  assert.equal([...squares(sectors(track, s, ghost)).split('\n')[0]][2], '🟥');
  assert.equal(sectors(track, g.splits, null), null);
});

ok('a ghost kept before it timed its gates: read off its poses, never red against itself', () => {
  const { gates, ...old } = ghost;
  assert.ok(sectors(track, g.splits, old).flat().every(m => m !== 'behind'));
});

console.log(`${n} tests, all green`);
