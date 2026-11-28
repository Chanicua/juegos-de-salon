#!/usr/bin/env node
/**
 * Memorice's points ×10, once (the owner's request): a round cleared went from 1 point to 10
 * (`POINTS_PER_ROUND`, cup/games/memory/engine.js). This multiplies the rows already in the tables
 * (`records/memory…/<period>/<jid>`) so old and new games compare fairly, and gives each its new `k`.
 *
 *   node tools/firebase/memory-points-x10.mjs --before <ms|ISO>           dry run
 *   node tools/firebase/memory-points-x10.mjs --before <ms|ISO> --apply   writes it
 *
 * `--before` is the time the change reached players: only rows written before it (`at`) are old,
 * so a row already on the new scale is never multiplied. It runs once: `--apply` leaves the marker
 * `migraciones/memory-x10` (only the admin can read or write it) and refuses to run again.
 *
 * Needs the service account key (see tools/firebase/firebase-admin.mjs).
 */
import { claveOrden, S_MAX } from '../../public/assets/js/records.js';
import { POINTS_PER_ROUND } from '../../public/cup/games/memory/engine.js';
import { firebaseConfig } from '../../public/assets/js/firebase-config.js';
import { token, read, write, fail } from './firebase-admin.mjs';

async function hijos(path, t) {
  const res = await fetch(`${firebaseConfig.databaseURL}/${path}.json?shallow=true&access_token=${encodeURIComponent(t)}`);
  if (!res.ok) fail(`Could not list ${path}/ (HTTP ${res.status})`);
  return Object.keys((await res.json()) || {});
}

/** The table ids that hold Memorice: `memory` and its variants (`memory_<v>`). */
export const esTablaMemory = id => id === 'memory' || id.startsWith('memory_');

/** The changes for the tables `{ <tabla>: { <period>: { <jid>: row } } }`, as one PATCH. */
export function cambios(tablas, before) {
  const c = {};
  for (const [tb, periodos] of Object.entries(tablas || {})) {
    if (!esTablaMemory(tb)) continue;
    for (const [p, filas] of Object.entries(periodos || {})) {
      for (const [jid, f] of Object.entries(filas || {})) {
        if (!f || !(Number(f.at) < before) || !Number.isFinite(f.s)) continue;
        const s = Math.min(S_MAX, f.s * POINTS_PER_ROUND), ms = f.ms || 0;
        c[`records/${tb}/${p}/${jid}/s`] = s;
        c[`records/${tb}/${p}/${jid}/k`] = claveOrden(s, ms);
      }
    }
  }
  return c;
}

async function main() {
  const a = process.argv.slice(2), i = a.indexOf('--before');
  const raw = i >= 0 ? a[i + 1] : '';
  const before = /^\d+$/.test(raw || '') ? Number(raw) : Date.parse(raw || '');
  if (!Number.isFinite(before)) fail('Usage: node tools/firebase/memory-points-x10.mjs --before <ms|ISO> [--apply]');
  const t = await token();
  if (await read('migraciones/memory-x10', t)) fail('Already done: migraciones/memory-x10 is set.');
  const ids = (await hijos('records', t)).filter(esTablaMemory);
  const tablas = {};
  for (const id of ids) tablas[id] = await read(`records/${id}`, t);
  const c = cambios(tablas, before);
  console.log(`${Object.keys(c).length / 2} rows to multiply in ${ids.join(', ') || 'no table'}.`);
  if (!a.includes('--apply')) { console.log('Dry run: add --apply to write it.'); return; }
  await write('', 'PATCH', { ...c, 'migraciones/memory-x10': { at: Date.now(), before } }, t);
  console.log('✓ done');
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
