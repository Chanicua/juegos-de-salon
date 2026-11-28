/**
 * Drift's car (livery.js, the redesign B1), in node: the colour and the number kept, read back sound.
 *   node public/labs/drift/livery.test.mjs
 */
import assert from 'node:assert/strict';
import { COLOURS, NUMBER, DEFAULT, clean, load, save, shades, mixHex, key } from './livery.js';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('✓', name); };
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };

ok('a new phone races the car’s own: pink, 17', () => {
  assert.deepEqual(load(mem()), DEFAULT);
  assert.deepEqual(DEFAULT, { colour: 'pink', number: 17 });
  assert.equal(COLOURS.pink, '#ff2e88');
});

ok('a choice is kept on the phone and read back', () => {
  const s = mem();
  save({ colour: 'blue', number: 7 }, s);
  assert.deepEqual(load(s), { colour: 'blue', number: 7 });
  assert.notEqual(key(load(s)), key(DEFAULT));
});

ok('anything else falls back to the car’s own: an unknown colour, a number out of 1…99, a broken save', () => {
  assert.deepEqual(clean({ colour: 'gold', number: 7 }), { colour: 'pink', number: 7 });
  for (const bad of [0, 100, -3, 'x', null]) assert.equal(clean({ colour: 'red', number: bad }).number, 17, String(bad));
  assert.equal(clean({ colour: 'red', number: '42' }).number, 42);
  assert.equal(clean({ number: NUMBER.max }).number, 99);
  const s = mem(); s.setItem('juegos-de-salon:drift:livery', '{oops'); assert.deepEqual(load(s), DEFAULT);
});

ok('every colour has its shades: lighter lit, darker in shadow, darkest deep', () => {
  const lum = h => [1, 3, 5].reduce((t, i) => t + parseInt(h.slice(i, i + 2), 16), 0);
  for (const [id, c] of Object.entries(COLOURS)) {
    const s = shades(c);
    assert.ok(lum(s.light) > lum(s.body) && lum(s.body) > lum(s.dark) && lum(s.dark) > lum(s.deep), id);
    for (const k of ['body', 'light', 'dark', 'deep', 'roof', 'spoiler', 'mirror']) assert.match(s[k], /^#[0-9a-f]{6}$/, `${id} ${k}`);
  }
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
});

console.log(`${n} tests, all green`);
