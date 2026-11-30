// The duels' «your duel ended» pop-up (duel-result.js): which ended duels it announces, once each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dueResults, ending, WINDOW } from './duel-result.js';
import { ago } from './duels-home.js';
import { TEXTS } from './duels-texts.js';

const H = 3600000, now = Date.now();
const r = (s, horas) => ({ s, ms: 50000, at: now - horas * H });
// A best of 3 started `horas` ago; `rs`: { jid: { round: result } }
const duel = (id, horas, rs = {}) => ({ id, a: 'yo', b: 'ana', an: 'YO', bn: 'ANA', f: 'bo3', g: 'reinas', at: now - horas * H, r: rs });

test('a duel my rival finished while I was away is announced; one I finished is not', () => {
  const rivalLast = duel('d1', 10, { yo: { 0: r(90, 9), 1: r(90, 8) }, ana: { 0: r(10, 3), 1: r(10, 2) } });
  const mineLast = duel('d2', 10, { yo: { 0: r(90, 2), 1: r(90, 1) }, ana: { 0: r(10, 4), 1: r(10, 3) } });
  assert.deepEqual(dueResults([rivalLast, mineLast], 'yo').map(x => x.d.id), ['d1']);
  assert.equal(dueResults([rivalLast], 'yo')[0].e.gano, 1);
});

test('a duel ended by its three days is announced, at the end of its clock', () => {
  const d = duel('d3', 80, { yo: { 0: r(90, 79) } });
  const x = ending(d, 'yo');
  assert.equal(x.sawIt, false);
  assert.equal(x.at, d.at + 3 * 86400000);
  assert.equal(dueResults([d], 'yo').length, 1);
});

test('never an open duel, one already seen, a demo or one older than the window', () => {
  assert.equal(dueResults([duel('d4', 2, { ana: { 0: r(10, 1) } })], 'yo').length, 0);
  const done = duel('d5', 10, { yo: { 0: r(90, 9), 1: r(90, 8) }, ana: { 0: r(10, 3), 1: r(10, 2) } });
  assert.equal(dueResults([done], 'yo', { d5: 1 }).length, 0);
  assert.equal(dueResults([{ ...done, id: 'demo1' }], 'yo').length, 0);
  assert.equal(dueResults([done], 'yo', {}, now + WINDOW + H).length, 0);
});

test('several are announced newest first', () => {
  const a = duel('d6', 80, { yo: { 0: r(90, 79) } });
  const b = duel('d7', 10, { yo: { 0: r(90, 9), 1: r(90, 8) }, ana: { 0: r(10, 3), 1: r(10, 2) } });
  assert.deepEqual(dueResults([a, b], 'yo').map(x => x.d.id), ['d7', 'd6']);
});

test('how long ago, in every language', () => {
  for (const T of Object.values(TEXTS)) {
    assert.match(ago(T, now - 5 * 60000, now), /5/);
    assert.match(ago(T, now - 3 * H, now), /3/);
    assert.equal(ago(T, now - 30 * H, now), T.agoYesterday);
  }
});
