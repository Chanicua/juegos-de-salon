/**
 * Drift's pace notes (notes.js), in node: every circuit gets its bends read, each with a direction and a
 * grade that follows its radius; the notes show ahead of the car and wrap round a loop; the arrows draw.
 *   node public/labs/drift/notes.test.mjs
 */
import assert from 'node:assert/strict';
import * as E from './engine.js';
import { paceNotes, notesAhead, arrowPath, gradeOf, THEN, MIN_AHEAD } from './notes.js';
import { chevronBoards } from './scene3d.js';
import { TRACKS, STAGES } from './tracks.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const circuits = [...new Set(STAGES)].map(id => E.buildTrack(TRACKS[id]));

ok('the grades follow the radius: 6 from 150 m … 1 under 24 m', () => {
  assert.equal(gradeOf(400), 6); assert.equal(gradeOf(150), 6); assert.equal(gradeOf(100), 5);
  assert.equal(gradeOf(60), 4); assert.equal(gradeOf(40), 3); assert.equal(gradeOf(30), 2); assert.equal(gradeOf(12), 1);
});

ok('a straight road has no notes; one bend has one, its way and its grade', () => {
  assert.deepEqual(paceNotes(E.buildTrack({ id: 'flat', gates: 1, relief: false, pieces: [['S', 600]] })), []);
  const left = paceNotes(E.buildTrack({ id: 'bend', gates: 1, relief: false, pieces: [['S', 200], ['L', 30, 90], ['S', 200]] }));
  assert.equal(left.length, 1);
  assert.equal(left[0].dir, 'L');
  assert.ok(left[0].grade <= 3, `a 30 m bend is tight (${left[0].grade})`);
  const right = paceNotes(E.buildTrack({ id: 'bend', gates: 1, relief: false, pieces: [['S', 200], ['R', 120, 60], ['S', 200]] }));
  assert.equal(right[0].dir, 'R');
  assert.ok(right[0].grade >= 5, `a 120 m bend is fast (${right[0].grade})`);
});

ok('every circuit reads between 5 and 30 bends, in order, each a real bend', () => {
  for (const t of circuits) {
    const notes = paceNotes(t);
    assert.ok(notes.length >= 5 && notes.length <= 30, `${t.id}: ${notes.length} notes`);
    for (let i = 0; i < notes.length; i++) {
      const a = notes[i];
      assert.ok(a.end >= a.s && a.grade >= 1 && a.grade <= 6 && (a.dir === 'L' || a.dir === 'R'), `${t.id}: ${JSON.stringify(a)}`);
      if (i) assert.ok(a.s > notes[i - 1].s, `${t.id}: in order`);
      if (a.then) { const b = notes[(i + 1) % notes.length]; assert.ok(((b.s - a.end + t.length) % t.length) <= THEN + 1, `${t.id}: «then» only for a close pair`); }
    }
  }
});

ok('the note shows ahead of the car, stays through the bend, and wraps round the lap', () => {
  const notes = [{ s: 300, end: 340, dir: 'L', grade: 3, tightens: false, then: false }, { s: 900, end: 960, dir: 'R', grade: 2, tightens: true, then: false }];
  assert.deepEqual(notesAhead(notes, 100, 20, 1000), [], 'far away: nothing');
  assert.equal(notesAhead(notes, 300 - MIN_AHEAD + 5, 5, 1000)[0].s, 300, 'slow: within the least distance');
  assert.equal(notesAhead(notes, 300 - 70, 40, 1000)[0].s, 300, 'fast: 2.5 s ahead');
  assert.equal(notesAhead(notes, 330, 30, 1000)[0].s, 300, 'in the bend: its note stays');
  assert.equal(notesAhead([{ ...notes[0], s: 40, end: 80 }], 980, 30, 1000)[0]?.s, 40, 'near the line: the first bend of the lap comes round');
  assert.deepEqual(notesAhead([{ ...notes[0], s: 40, end: 80 }], 980, 30, 1000, false), [], 'a stage does not wrap');
  const pair = [{ ...notes[0], then: true }, notes[1]];
  assert.equal(notesAhead(pair, 260, 20, 1000).length, 2, 'a close pair shows both');
});

ok('the arrows draw inside their box for every grade, both ways', () => {
  for (const dir of ['L', 'R']) for (let gr = 1; gr <= 6; gr++) {
    const { line, head } = arrowPath(dir, gr);
    for (const v of (line + head).match(/-?\d+(\.\d+)?/g).map(Number)) assert.ok(v >= 0 && v <= 48, `${dir}${gr}: ${v} out of the box`);
  }
  // A left bend's arrow ends left of where it starts, a right one's right
  const endX = d => Number(arrowPath(d, 3).line.split('L').at(-1).trim().split(' ')[0]);
  assert.ok(endX('L') < 24 && endX('R') > 24);
});

ok('the chevron boards stand outside the tight bends, off the road', () => {
  for (const t of circuits) {
    const boards = chevronBoards(t);
    const tight = paceNotes(t).filter(x => x.grade <= 2).length;
    assert.ok(!tight || boards.length >= tight * 2, `${t.id}: ${boards.length} boards for ${tight} tight bends`);
    for (const b of boards) {
      const near = t.pts.reduce((m, p) => Math.min(m, Math.hypot(p.x - b.x, p.y - b.y) - p.w / 2), Infinity);
      assert.ok(near > 1.5, `${t.id}: a board ${near.toFixed(1)} m from the road`);
    }
  }
});

console.log(`\n${n} checks passed`);
