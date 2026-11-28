import assert from 'node:assert/strict';
import { cambios, esTablaMemory } from './memory-points-x10.mjs';
import { claveOrden } from '../../public/assets/js/records.js';

assert.ok(esTablaMemory('memory') && esTablaMemory('memory_copa') && !esTablaMemory('memorynot') && !esTablaMemory('stick'));
const tablas = {
  memory: { siempre: { a: { s: 7, ms: 900, at: 10 }, b: { s: 70, ms: 5, at: 30 }, c: { s: 8, ms: 1, at: 25 } } },
  stick: { siempre: { a: { s: 7, ms: 0, at: 1 } } },
};
const c = cambios(tablas, 20);
// Only the old row of Memorice: not the new one, not another game
assert.deepEqual(c, { 'records/memory/siempre/a/s': 70, 'records/memory/siempre/a/k': claveOrden(70, 900) });
console.log('memory-points-x10 ok');
