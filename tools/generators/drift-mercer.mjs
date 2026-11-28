/**
 * Drift's Mercer Island circuit (the owner, 2026-11-28: «haz un circuito simulando la isla de Mercer
 * Island», with a map of its shore as reference). The shore, traced by hand from that map as points
 * (pixels, y down), is smoothed, scaled to a lap of about a minute, cut into the engine's pieces
 * (straights and arcs, 16 m radius or more), closed, and given the generator's features and checks
 * (drift-tracks.mjs: ramps, a fork, a narrow stretch, people, the autopilot's clean lap at a par
 * of 55 to 65 s). It starts on the east shore heading north and runs round anticlockwise, so the map
 * and the minimap show the island the right way up.
 *
 *   node tools/generators/drift-mercer.mjs            writes public/labs/drift/mercer.js
 *   node tools/generators/drift-mercer.mjs --check    says whether the committed file is what it would write
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as E from '../../public/labs/drift/engine.js';
import { scenery, solids, seeded, people } from '../../public/labs/drift/scenery.js';
import { end, clear, features, technical, intoPits } from './drift-tracks.mjs';

const OUT = fileURLToPath(new URL('../../public/labs/drift/mercer.js', import.meta.url));
const DEG = Math.PI / 180;
/** The most a 20 m chunk turns (°) and still counts as straight. */
const STRAIGHT = 4.5;
/** Neighbouring arcs of one side join when their radii are within this ratio. */
const JOIN = 2;

// The shore, anticlockwise from the east shore (the long straight start), in the map's pixels
const SHORE = [
  [500, 700], [502, 620], [505, 545], [515, 480], [535, 420], [560, 370], [573, 330], [555, 312],
  [520, 296], [470, 275], [440, 252], [400, 232], [365, 215], [350, 180], [345, 130], [330, 100],
  [290, 112], [250, 125], [215, 112], [180, 110], [140, 122], [100, 130], [90, 180], [110, 235],
  [150, 285], [200, 345], [240, 405], [270, 480], [290, 560], [300, 630], [275, 720], [240, 800],
  [195, 840], [185, 885], [205, 930], [250, 1000], [300, 1050], [345, 1058], [400, 1035], [445, 990],
  [480, 935], [495, 880], [492, 800],
];

/** A closed polyline smoothed (Chaikin, n rounds) and resampled every `step` units. */
function smooth(P, rounds, step) {
  let Q = P;
  for (let r = 0; r < rounds; r++) Q = Q.flatMap((p, i) => { const q = Q[(i + 1) % Q.length]; return [[0.75 * p[0] + 0.25 * q[0], 0.75 * p[1] + 0.25 * q[1]], [0.25 * p[0] + 0.75 * q[0], 0.25 * p[1] + 0.75 * q[1]]]; });
  const out = []; let carry = 0;
  for (let i = 0; i < Q.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let d = carry; d < L; d += step) out.push([a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L]);
    carry = (carry - L) % step; if (carry < 0) carry += step;
  }
  return out;
}

/** The pieces of the shore at `scale` m per pixel: a turn per 20 m chunk, straight when it barely turns. */
function piecesOf(scale) {
  const P = smooth(SHORE.map(([x, y]) => [x * scale, -y * scale]), 4, 20);
  const n = P.length, head = i => { const a = P[i], b = P[(i + 1) % n]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
  // Start heading north from the first point (the engine's start)
  const raw = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    let d = head((i + 1) % n) - head(i);
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    raw.push(d); total += d;
  }
  // The turns, nudged so they make exactly a whole turn left, then capped at 16 m radius per 20 m
  const fix = (2 * Math.PI - total) / n;
  const turns = raw.map(d => d + fix);
  const max = 20 / 16;
  const seq = [];
  const first = head(0);   // the shore's heading at the start; the pieces start facing north
  if (Math.abs(first - Math.PI / 2) > 0.3) throw new Error('the start is not heading north');
  seq.push(['S', 20]);
  // A chunk that barely turns is straight when it is part of a run of four or more such chunks (a
  // shore that runs on), so a long bend is not broken by one gentle chunk in its middle
  const T = turns.slice(0, -1), low = T.map(d => Math.abs(d) / DEG < STRAIGHT);
  const arc = (d, len) => { const deg = Math.max(0.3, Math.min(Math.abs(d), max * len / 20) / DEG); seq.push([d > 0 ? 'L' : 'R', Math.round(len / (deg * DEG)), Math.round(deg * 10) / 10]); };
  for (let i = 0; i < T.length;) {
    let j = i; while (j < T.length && low[j]) j++;
    if (j - i >= 4) {
      // The run is straight, and what it turned in all is turned in a short bend at its end, so the
      // road keeps the shore's heading
      const turn = T.slice(i, j).reduce((a, b) => a + b, 0), L = 20 * (j - i);
      if (Math.abs(turn) / DEG < 1) seq.push(['S', L]);
      else { seq.push(['S', L - 40]); arc(turn, 40); }
      i = j; continue;
    }
    arc(T[i], 20); i++;
  }
  // Merge runs: straights add up; arcs of the same side and radius join
  const out = [];
  for (const p of seq) {
    const q = out.at(-1);
    if (q && p[0] === 'S' && q[0] === 'S') q[1] += p[1];
    else if (q && p[0] === q[0] && p[0] !== 'S' && Math.max(p[1], q[1]) / Math.min(p[1], q[1]) < JOIN) {
      // One arc of the same length and turn
      const len = p[1] * p[2] + q[1] * q[2], deg = p[2] + q[2];
      q[1] = Math.round(len / deg); q[2] = Math.round(deg * 10) / 10;
    } else out.push([...p]);
  }
  // Exactly 360°: the last arc takes what rounding left
  const turned = out.reduce((t, [k, , d]) => t + (k === 'S' ? 0 : k === 'L' ? d : -d), 0);
  const last = out.findLast(p => p[0] === 'L');
  last[2] = Math.round((last[2] + 360 - turned) * 1000) / 1000;
  return out;
}

/** Closes the pieces: two straights (headings far apart, new ones between arcs if need be) take what the road misses at the end. */
function close(pieces) {
  const heads = []; let h = Math.PI / 2;
  for (const p of pieces) { heads.push(h); if (p[0] !== 'S') h += (p[0] === 'L' ? 1 : -1) * p[2] * DEG; }
  const g = end(pieces);
  let best = null;
  const at = [...pieces.keys()].filter(i => i > 0 && i < pieces.length - 1);
  const base = i => pieces[i][0] === 'S' ? pieces[i][1] : 0;
  for (const i of at) for (const j of at) {
    if (j <= i || Math.abs(Math.sin(heads[j] - heads[i])) < 0.6) continue;
    const ui = [Math.cos(heads[i]), Math.sin(heads[i])], uj = [Math.cos(heads[j]), Math.sin(heads[j])];
    const det = ui[0] * uj[1] - ui[1] * uj[0];
    const Li = (-g.x * uj[1] + g.y * uj[0]) / det, Lj = (-ui[0] * g.y + ui[1] * g.x) / det;
    if (base(i) + Li < 0 || base(j) + Lj < 0) continue;
    const cost = Math.abs(Li) + Math.abs(Lj);
    if (!best || cost < best.cost) best = { i, j, Li, Lj, cost };
  }
  const out = pieces.map(p => [...p]);
  // From the later one, so inserting does not move the earlier index
  for (const [k, L] of [[best.j, best.Lj], [best.i, best.Li]]) {
    if (out[k][0] === 'S') out[k][1] = Math.round((out[k][1] + L) * 10) / 10;
    else out.splice(k, 0, ['S', Math.round(L * 10) / 10]);
  }
  return out;
}

/** The circuit at `scale`, with the generator's features and checks, or null. */
function circuit(scale, n) {
  const rnd = seeded(`drift:mercer:${n}`);
  const stage = { id: 'mercer', name: 'Mercer Island', loop: true, gates: 10, surface: 'gravel', setting: 'forest', pieces: close(piecesOf(scale)) };
  let t = E.buildTrack(stage);
  if (!clear(t)) return null;
  Object.assign(stage, features(stage, rnd));
  if (!stage.ramps.length || !stage.forks.length) return null;
  const tech = technical(stage, rnd);
  if (!tech.narrow.length || !tech.mid) return null;
  stage.narrow = tech.narrow;
  if (tech.zones) stage.zones = tech.zones.map(({ mid, ...z }) => z);
  t = E.buildTrack(stage);
  const { stands, crowd } = people(t);
  if (stands.length < 2 || crowd.filter(c => c.kind === 'fan').length < 30) return null;
  const land = scenery(t, stage.setting);
  t.solids = solids(land);
  const g = E.newGame({ track: t });
  let worstOff = 0;
  for (let i = 0; i < 120 * 120 && g.mode !== 'done'; i++) { E.step(g, E.autopilot(g)); g.events.length = 0; worstOff = Math.max(worstOff, g.off); }
  if (g.mode !== 'done' || g.missed || g.car.hits.length || worstOff > 1.5 || g.t < 55000 || g.t > 65000) return { fail: { scale, t: g.t, missed: g.missed, hits: g.car.hits.length, worstOff, len: Math.round(t.length) } };
  const par = Math.round(g.t);
  if (!intoPits(g, land.pit)) return { fail: { scale, pits: false } };
  return { ...stage, par };
}

function find() {
  for (const scale of [0.82, 0.8, 0.84, 0.78, 0.86, 0.76]) for (let n = 0; n < 30; n++) {
    const c = circuit(scale, n);
    if (c && !c.fail) return c;
    if (process.env.DEBUG && c) console.error(c.fail);
  }
  throw new Error('no Mercer Island circuit meets the standards');
}

function write(c) {
  return `/**
 * Drift: the Mercer Island circuit (the owner, 2026-11-28), its shore traced into pieces by
 * tools/generators/drift-mercer.mjs (do not edit by hand: change the generator and run it).
 */
export const MERCER = ${JSON.stringify(c).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")};
`;
}

const text = write(find());
if (process.argv.includes('--check')) {
  const same = readFileSync(OUT, 'utf8') === text;
  console.log(same ? '✓ mercer.js is what the generator writes' : '✗ mercer.js differs from the generator: run node tools/generators/drift-mercer.mjs');
  process.exit(same ? 0 : 1);
}
writeFileSync(OUT, text);
console.log(`wrote ${OUT}`);
