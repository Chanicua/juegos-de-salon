/**
 * Drift's circuits (docs/rally/core.md, section 4): draws closed circuits from a seeded generator,
 * keeps those that meet the standards below, and writes them to public/labs/drift/circuits.js as
 * data (pieces and features), so every phone builds the same circuit without deciding anything.
 *
 *   node tools/generators/drift-tracks.mjs            writes the pools: the week's (12 circuits) and the day's (28)
 *   node tools/generators/drift-tracks.mjs --check    says whether the committed pool is what it would write
 *
 * The standards (the owner, 2026-11-27: «el circuito debe durar aproximadamente 1 minuto… un circuito
 * cerrado»; «es importante definir los estándares»), each checked here and again in engine.test.mjs:
 *
 *   1. Closed: the pieces turn exactly 360° and two straights are solved so the road meets its start;
 *      the start and the finish are one line, on a straight.
 *   2. Three laps of about 30 s (the redesign A4, decision 18; about a minute until then): the
 *      autopilot (par) races its three laps, from a standing start, in RACE s, on its own surfaces.
 *   3. 4 or 5 gates a lap (8 to 10 until the redesign A4), evenly spaced; none within 25 m of a ramp, none within 30 m of where a
 *      fork parts or meets the main road (a gate inside a fork stands across both roads).
 *   4. Clear of itself: the road never comes within 30 m of another part of itself (80 m apart along it).
 *   5. Bends of 16 m radius or more; at most two hairpins (under 22 m). Most long straights bend
 *      gently on the way (sweepers: a wide S of 300 to 500 m radius, nearly flat out on gravel), and
 *      the engine eases every piece into the next (`EASE`), so no bend starts at once.
 *  5b. Technical (the owner, 2026-11-28, option A, «más desafío» for skilled players): at least one
 *      chicane (a left-right-left of 30 to 45 m on a straight) and one more technical bend (a chicane,
 *      or a bend that tightens to 0.6 of its radius halfway round); a narrow stretch (NARROW, 5.2 m,
 *      100 to 160 m, 50 m from any bend under 30 m and from a hairpin's widening); and a bend whose
 *      grip drops halfway round (on asphalt, gravel from its apex; on gravel, asphalt up to it).
 *   6. (Boost pads, until the redesign of 2026-11-28: the turbo is earned by drifting now.)
 *   7. Ramps, on straights, 30 m after a bend and with `rampRun` m of straight after them: the flight
 *      at the fastest the autopilot takes it with the turbo's 25 % on top, and 40 m to land and brake
 *      (the calibration, tools/generators/drift-humans.mjs: ramps 30 m from a hairpin crashed every expert).
 *   8. Forks, each another road round a bend (radius 40 m or more, turning 35° or more),
 *      140 to 280 m long and 18 to 40 m from the main road at its widest: a cut inside the bend on
 *      gravel (shorter, tighter) or a sweep outside it on asphalt (longer, wider); no bend on it under
 *      24 m, 12 m from the main road in its middle third, 20 m clear of the rest of the road.
 *   9. The settings take turns (meadow, forest, plain); a plain is asphalt, the others gravel, some
 *      with an asphalt stretch (no rain since the redesign of 2026-11-28).
 *  10. People: grandstands round the line and halfway round, and at least two crowds, which stand
 *      at bends tighter than 45 m (scenery.js `people`); the pits and the flag marshal by the line.
 *  11. The autopilot laps it clean with the setting's own scenery: no gate missed, no crash, never
 *      long off the road.
 *  7b. A lap of 30 s rarely has room for a ramp and a fork (the redesign A4): the pool takes turns,
 *      a ramp on every other circuit and a fork on the rest, and keeps both where they fit.
 *  11b. An animal crosses the road somewhere (animals.js: one on a lap of 30 s, two on a longer one).
 *  12. After the finish the pits' driver parks the car in its box (within 2 m) in 8 s, unharmed (finale.js).
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as E from '../../public/labs/drift/engine.js';
import { scenery, solids, seeded, people } from '../../public/labs/drift/scenery.js';
import { park, parked } from '../../public/labs/drift/finale.js';

const OUT = fileURLToPath(new URL('../../public/labs/drift/circuits.js', import.meta.url));
const OUT_DAY = fileURLToPath(new URL('../../public/labs/drift/circuits-day.js', import.meta.url));
/** The pools (decision 20): the week's circuits, for the ranking and its ghosts, and the day's, for La Copa, Uno al día and Duels. */
const POOL = 12, POOL_DAY = 28;
/** A circuit is raced this many times (decision 18). */
export const LAPS = 3;
const DEG = Math.PI / 180;
/** The autopilot's race, its three laps from a standing start (ms). */
const RACE = [78000, 90000];
const SETTINGS = ['meadow', 'forest', 'plain'];
/**
 * The straight a ramp needs after it: its flight (2 v² lift / gravity) at the fastest the car gets
 * there, and 40 m to land and brake. Since the redesign A4 the speed is the autopilot's at the ramp
 * with the turbo's 25 % on top (`rampRun`), checked once the circuit is raced; a ramp is first placed
 * only where RAMP_MIN m of straight follow it. (Until then it was the top speed's: 155 m, which a lap of
 * 30 s hardly ever has.)
 */
export const rampRun = v => Math.round(2 * (v * E.TUNING.boostTop) ** 2 * E.TUNING.rampLift / E.TUNING.gravity + 40);
const RAMP_MIN = 40;

/** Where a list of pieces ends, from the origin facing north: { x, y, h }. */
export function end(pieces) {
  let x = 0, y = 0, h = Math.PI / 2;
  for (const [kind, a, b] of pieces) {
    if (kind === 'S') { x += Math.cos(h) * a; y += Math.sin(h) * a; continue; }
    const th = (kind === 'L' ? 1 : -1) * b * DEG, chord = 2 * a * Math.sin(b * DEG / 2);
    x += Math.cos(h + th / 2) * chord; y += Math.sin(h + th / 2) * chord; h += th;
  }
  return { x, y, h };
}

/** A circuit's pieces, closed: arcs turning 360° in all, straights between them, two solved to close. */
function pieces(rnd) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  const RADII = [16, 20, 26, 34, 45, 60, 80, 110];
  for (let tries = 0; tries < 200; tries++) {
    const n = 4 + Math.floor(rnd() * 3);
    const arcs = [];
    for (let i = 0; i < n - 1; i++) {
      const r = pick(RADII), left = rnd() < 0.68;
      const most = r < 22 ? 180 : r < 50 ? 120 : r < 100 ? 90 : 60;
      arcs.push([left ? 'L' : 'R', r, 5 * Math.round((25 + rnd() * (most - 25)) / 5)]);
    }
    const turned = arcs.reduce((t, [k, , d]) => t + (k === 'L' ? d : -d), 0);
    const rest = 360 - turned;
    if (Math.abs(rest) < 20 || Math.abs(rest) > 150) continue;
    const r = rest > 0 ? pick(RADII.slice(2)) : pick(RADII.slice(4));
    arcs.splice(Math.floor(rnd() * arcs.length) + 1, 0, [rest > 0 ? 'L' : 'R', r, Math.abs(rest)]);
    if (arcs.filter(a => a[1] < 22).length > 2) continue;
    // Straights: one before each arc and one after the last (with the first, the start straight)
    const S = Array.from({ length: arcs.length + 1 }, () => Math.round(15 + Math.pow(rnd(), 0.9) * 110));
    // Sweepers: a long straight (not the start's, not a solved one) often bends gently on its way, a
    // wide S that leaves it where it was heading (the owner, 2026-11-27: «más curvas suaves»)
    // Chicanes (the owner, 2026-11-28, option A: «tramos técnicos»): one long straight in four becomes a
    // quick left-right-left (or right-left-right) of 30 to 45 m that leaves the car on its line
    const sweep = S.map(() => {
      const u = rnd();
      if (u < 0.25) return { r: pick([30, 38, 45]), wave: true, left: rnd() < 0.5, lead: rnd(), chicane: 22 + Math.floor(rnd() * 12) };
      return u < 0.5 ? { r: pick([300, 400, 500]), wave: rnd() < 0.5, left: rnd() < 0.5, lead: rnd() } : null;
    });
    const straightOf = (m, out) => {
      const L = S[m], w = sweep[m];
      const arcs4 = w && w.wave ? 4 : 2, d = !w ? 0 : w.chicane ? (arcs4 * w.r * w.chicane * DEG <= 0.7 * L ? w.chicane : 0) : Math.min(14, Math.floor(0.6 * L / (arcs4 * w.r * DEG)));
      if (!w || m === 0 || m === arcs.length || L < 100 || d < 3) { out.push(['S', L]); return; }
      const A = arcs4 * w.r * d * DEG, a = Math.round((L - A) * (0.2 + 0.6 * w.lead));
      const [one, two] = w.left ? ['L', 'R'] : ['R', 'L'];
      if (w.chicane) out.chicanes = (out.chicanes || 0) + 1;
      out.push(['S', a], [one, w.r, d], ...(w.wave ? [[two, w.r, 2 * d], [one, w.r, d]] : [[two, w.r, d]]), ['S', Math.round((L - A - a) * 10) / 10]);
    };
    // Tightening bends: some long bends close up halfway round (their second half at 0.6 of the radius),
    // so the line taken at the entry runs wide at the exit
    const tighten = arcs.map(a => a[1] >= 45 && a[2] >= 50 && rnd() < 0.35);
    const arcOf = (i, out) => {
      const [k, r, d] = arcs[i];
      if (!tighten[i]) { out.push(arcs[i]); return; }
      out.tightens = (out.tightens || 0) + 1;
      const d1 = 5 * Math.round(d / 2 / 5);
      out.push([k, r, d1], [k, Math.round(r * 0.6), d - d1]);
    };
    const seq = () => { const out = []; arcs.forEach((a, i) => { straightOf(i, out); arcOf(i, out); }); straightOf(arcs.length, out); return out; };
    // Solve two straights (not the start's ones) whose headings differ enough, so the road closes
    const heads = []; let h = Math.PI / 2;
    arcs.forEach((a, i) => { heads.push(h); h += (a[0] === 'L' ? 1 : -1) * a[2] * DEG; });
    const cand = [];
    for (let i = 1; i < arcs.length; i++) for (let j = i + 1; j < arcs.length; j++) if (Math.abs(Math.sin(heads[j] - heads[i])) > 0.6) cand.push([i, j]);
    if (!cand.length) continue;
    const [i, j] = pick(cand);
    sweep[i] = sweep[j] = null;
    S[i] = 0; S[j] = 0;
    const g = end(seq());
    // g + Li·ui + Lj·uj = 0
    const ui = [Math.cos(heads[i]), Math.sin(heads[i])], uj = [Math.cos(heads[j]), Math.sin(heads[j])];
    const det = ui[0] * uj[1] - ui[1] * uj[0];
    const Li = (-g.x * uj[1] + g.y * uj[0]) / det, Lj = (-ui[0] * g.y + ui[1] * g.x) / det;
    if (!(Li >= 20 && Li <= 220 && Lj >= 20 && Lj <= 220)) continue;
    S[i] = Math.round(Li * 10) / 10; S[j] = Math.round(Lj * 10) / 10;
    // The start and finish on a straight: the first and last straights make it, 60 m or more together
    if (S[0] < 30) S[0] = 30;
    if (S[arcs.length] < 30) S[arcs.length] = 30;
    // Lengthening the start straights reopened the road: solve again
    S[i] = 0; S[j] = 0;
    const g2 = end(seq());
    const Li2 = (-g2.x * uj[1] + g2.y * uj[0]) / det, Lj2 = (-ui[0] * g2.y + ui[1] * g2.x) / det;
    if (!(Li2 >= 20 && Li2 <= 220 && Lj2 >= 20 && Lj2 <= 220)) continue;
    S[i] = Math.round(Li2 * 10) / 10; S[j] = Math.round(Lj2 * 10) / 10;
    // At least one chicane and one more technical bend (a chicane or a tightening bend)
    const out = seq();
    if (!out.chicanes || (out.chicanes || 0) + (out.tightens || 0) < 2) continue;
    return [...out];
  }
  return null;
}

/** Whether the road stays 30 m clear of itself (parts 80 m apart along a closed lap). */
export function clear(t, gap = 30, apart = 80) {
  const P = t.pts.filter((_, i) => i % 2 === 0), L = t.length;
  for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
    const ds = Math.min(P[b].s - P[a].s, L - (P[b].s - P[a].s));
    if (ds > apart && Math.hypot(P[a].x - P[b].x, P[a].y - P[b].y) < gap) return false;
  }
  return true;
}

/**
 * The straights of a built circuit: runs of points bending less than `most` (1/m: a radius over 800 m,
 * where a car flies true; the engine eases each bend into its straights, so few points read 0), as
 * { from, to } in m.
 */
function straights(t, most = 1 / 800) {
  const out = []; let from = null;
  for (const p of t.pts) {
    const flat = Math.abs(p.k) <= most;
    if (flat && from === null) from = p.s;
    if (!flat && from !== null) { out.push({ from, to: p.s }); from = null; }
  }
  if (from !== null) out.push({ from, to: t.length });
  return out;
}

/** The features of a circuit: ramps and forks, keeping clear of each other and the gates. */
export function features(stage, rnd) {
  const t = E.buildTrack(stage), L = t.length;
  const gates = t.gates.map(g => g.s);
  const nearGate = (s, d) => gates.some(g => Math.abs(g - s) < d) || s < d;
  const used = [];   // { from, to } stretches already taken
  const free = (a, b) => used.every(u => b < u.from - 20 || a > u.to + 20);
  const S = straights(t);
  // Ramps: on a straight, 30 m after its bend, with RAMP_MIN m of it ahead (and `rampRun`, checked once raced)
  const ramps = [];
  for (const st of S.filter(st => st.to - st.from >= 34 + RAMP_MIN).sort(() => rnd() - 0.5)) {
    if (ramps.length >= 1 + (rnd() < 0.4 ? 1 : 0)) break;
    // (4 m short of the bend: the ramp sits on the nearest point of the road, up to a step further on)
    // (the first place clear of the gates, from a random one along it; the finish straight too)
    const a0 = st.from + 30, room = st.to - st.from - 34 - RAMP_MIN, start = rnd() * room;
    for (let k = 0; k <= room; k += 2) {
      const s = Math.round(a0 + (start + k) % (room + 1e-9));
      if (nearGate(s, 25) || !free(s - 10, s + 30)) continue;
      ramps.push({ s }); used.push({ from: s - 10, to: s + 30 }); break;
    }
  }
  // Forks: another road round a bend (the owner, 2026-11-27: «la bifurcación no sirve de mucho porque
  // es muy breve»), 140 to 280 m long (220 to 400 until the laps of 30 s), so the player sees two ways and picks one. A cut runs inside the
  // bend on gravel: shorter, tighter. A sweep runs outside it on asphalt: longer, wider, faster.
  const forks = [];
  const bends = [];
  for (let i = 0, from = null, turn = 0, kmax = 0; i < t.pts.length; i++) {
    const p = t.pts[i], k = Math.abs(p.k) > 1 / 400 ? p.k : 0;
    if (k && from === null) { from = p.s; turn = 0; kmax = 0; }
    if (from !== null) { turn += p.k * (p.s - (t.pts[i - 1]?.s ?? p.s)); kmax = Math.max(kmax, Math.abs(p.k)); }
    if (from !== null && (!k || Math.sign(k) !== Math.sign(turn))) { bends.push({ from, to: p.s, turn, kmax }); from = null; }
  }
  const want = 1 + (rnd() < 0.4 ? 1 : 0);
  for (const bd of bends.filter(b => Math.abs(b.turn) >= 35 * DEG && b.kmax <= 1 / 40).sort(() => rnd() - 0.5)) {
    if (forks.length >= want) break;
    const len = Math.min(280, Math.max(140, Math.round(bd.to - bd.from + 70 + rnd() * 60)));
    const mid = (bd.from + bd.to) / 2, from = Math.round(mid - len / 2), to = from + len;
    if (from < 40 || to > L - 40 || !free(from, to)) continue;
    // No gate where the roads part or meet
    if (gates.some(g => (g >= from - 10 && g <= from + 30) || (g >= to - 30 && g <= to + 10))) continue;
    const cut = rnd() < 0.5, inside = bd.turn > 0 ? 'L' : 'R', side = cut ? inside : (inside === 'L' ? 'R' : 'L');
    const offset = Math.round(cut ? Math.min(40, 1 / bd.kmax - 26, 22 + rnd() * 18) : 18 + rnd() * 12);
    if (offset < 18) continue;
    const fork = { from, to, side, offset, surface: cut ? 'gravel' : 'asphalt' };
    const trial = E.buildTrack({ ...stage, forks: [fork] });
    const b = trial.branches[0];
    // Gentle enough to drive (no bend under 24 m), apart from the main road in its middle, clear of the rest
    if (b.pts.some(q => Math.abs(q.k) > 1 / 24)) continue;
    const ok = b.pts.every(q => trial.pts.every(p => {
      const ds = Math.min(Math.abs(p.s - q.s), L - Math.abs(p.s - q.s)), d = Math.hypot(q.x - p.x, q.y - p.y);
      const middle = q.s > from + len * 0.3 && q.s < to - len * 0.3;
      return (middle && d < 12) ? false : ds < 60 || d >= 20;
    }));
    if (!ok) continue;
    forks.push(fork); used.push({ from, to });
  }
  return { ramps, forks };
}

/**
 * The technical stretches (the owner, 2026-11-28, option A): a narrow stretch (NARROW m wide, 100 to
 * 160 m, never on a hairpin, a fork or a ramp), and on most circuits a bend whose grip drops
 * halfway round (asphalt into it, gravel from its apex on).
 */
export function technical(stage, rnd) {
  const t = E.buildTrack(stage), L = t.length;
  const taken = [...(stage.forks || []).map(f => [f.from - 40, f.to + 40]), ...(stage.ramps || []).map(r => [r.s - 40, r.s + 200])];
  const free = (a, b) => taken.every(([x, y]) => b < x || a > y);
  const narrow = [];
  for (let tries = 0; tries < 80 && !narrow.length; tries++) {
    const len = 100 + Math.round(rnd() * 60), from = Math.round(80 + rnd() * (L - len - 160)), to = from + len;
    if (!free(from, to) || t.pts.some(p => p.s >= from - 50 && p.s <= to + 50 && (Math.abs(p.k) > 1 / 30 || p.w > 7))) continue;
    narrow.push({ from, to }); taken.push([from - 20, to + 20]);
  }
  // The grip dropping mid-bend: from the apex of a bend of 30 to 90 m, 80 m of gravel (on a gravel
  // circuit, the bend's entry is asphalt instead, up to its apex)
  const zones = [...(stage.zones || [])];
  const bends = [];
  for (let i = 1, from = null; i < t.pts.length; i++) {
    const p = t.pts[i], k = Math.abs(p.k);
    if (k > 1 / 90 && from === null) from = p.s;
    if (from !== null && k <= 1 / 90) { if (p.s - from > 30) bends.push({ from, to: p.s }); from = null; }
  }
  const clearOfZones = (a, b) => zones.every(z => b < z.from - 30 || a > z.to + 30);
  for (const b of bends.sort(() => rnd() - 0.5)) {
    const apex = Math.round((b.from + b.to) / 2), mm = Math.max(...t.pts.filter(p => p.s >= b.from && p.s <= b.to).map(p => Math.abs(p.k)));
    if (mm > 1 / 30 || mm < 1 / 90) continue;
    const z = stage.surface === 'asphalt' ? { from: apex, to: apex + 80, surface: 'gravel' } : { from: Math.round(b.from - 80), to: apex, surface: 'asphalt' };
    if (z.from < 60 || z.to > L - 60 || !free(z.from, z.to) || !clearOfZones(z.from, z.to)) continue;
    zones.push(z); z.mid = true; break;
  }
  return { mid: zones.some(z => z.mid), narrow, ...(zones.length ? { zones: zones.sort((a, b) => a.from - b.from) } : {}) };
}

/** Standard 12: after the finish of run `g`, the pits' driver parks the car in its box within 8 s, unharmed. */
export function intoPits(g, pit) {
  if (!pit) return false;
  const hits = g.car.hits.length;
  for (let i = 0; i < 120 * 8 && !parked(g, pit); i++) { E.step(g, park(g, pit)); g.events.length = 0; }
  return parked(g, pit) && g.car.hits.length === hits && Math.hypot(g.car.x - pit.stop.x, g.car.y - pit.stop.y) < 2;
}

/** Circuit number `slot` of a pool (`c` the week's, `d` the day's), drawn from seed n, or null if no draw meets every standard. */
/** Why draws were turned down, by standard (for tuning the generator: `WHY` after `pool()`). */
export const WHY = {};
const no = r => { WHY[r] = (WHY[r] || 0) + 1; return true; };
export function circuit(slot, n, kind = 'c', tries = 400) {
  const setting = SETTINGS[slot % 3];
  const rnd = seeded(kind === 'c' ? `drift:circuit:${n}` : `drift:day:${n}`);
  for (let k = 0; k < tries; k++) {
    const p = pieces(rnd);
    if (!p && no('pieces')) continue;
    const surface = setting === 'plain' ? 'asphalt' : 'gravel';
    const stage = { id: `${kind}${String(slot + 1).padStart(2, '0')}`, loop: true, laps: LAPS, gates: 4 + Math.floor(rnd() * 2), surface, setting, pieces: p };
    let t = E.buildTrack(stage);
    if ((t.length < 500 || t.length > 850) && no('len ' + Math.round(t.length / 200) * 200)) continue;
    if (!clear(t) && no('clear')) continue;
    // An asphalt stretch on some gravel circuits: from a gate to another
    if (surface === 'gravel' && rnd() < 0.35) {
      const a = Math.floor(rnd() * (t.gates.length - 3));
      stage.zones = [{ from: Math.round(t.gates[a].s), to: Math.round(t.gates[a + 2].s), surface: 'asphalt' }];
    }
    Object.assign(stage, features(stage, rnd));
    // (a lap of 30 s rarely has room for both, the redesign A4: the pool takes turns, a ramp on every
    // other circuit and a fork on the rest, and keeps both where they fit)
    if (!(slot % 2 ? stage.ramps.length : stage.forks.length) && no(slot % 2 ? 'ramp' : 'fork')) continue;
    const tech = technical(stage, rnd);
    if (!tech.narrow.length && no('narrow')) continue;
    if (!tech.mid && no('mid')) continue;
    stage.narrow = tech.narrow;
    if (tech.zones) stage.zones = tech.zones.map(({ mid, ...z }) => z);
    t = E.buildTrack(stage);
    // An animal that crosses (animals.js): a lap of 30 s needs room for it
    if (!t.animals.length && no('animal')) continue;
    const { stands, crowd } = people(t);
    if (stands.length < 2 || crowd.filter(c => c.kind === 'fan').length < 30 || crowd.filter(c => c.kind === 'bale').length < 15) { no('people'); continue; }
    const land = scenery(t, setting);
    t.solids = solids(land);
    // The autopilot laps it: the par, clean
    const g = E.newGame({ track: t });
    let worstOff = 0;
    // (and the fastest it takes each ramp, for the room it needs after it)
    const rampV = t.ramps.map(() => 0);
    for (let i = 0; i < 120 * 150 && g.mode !== 'done'; i++) {
      E.step(g, E.autopilot(g)); g.events.length = 0; worstOff = Math.max(worstOff, g.off);
      t.ramps.forEach((r, k) => { if (Math.abs(g.progress - r.s) < 3) rampV[k] = Math.max(rampV[k], g.car.speed); });
    }
    const runs = straights(t);
    if (t.ramps.some((r, k) => { const st = runs.find(x => r.s >= x.from && r.s <= x.to); return !st || st.to - r.s < rampRun(rampV[k]); }) && no('ramp run')) continue;
    if ((g.mode !== 'done' || g.missed || g.car.hits.length || worstOff > 1.5) && no('clean')) continue;
    if ((g.t < RACE[0] || g.t > RACE[1]) && no('race ' + Math.round(g.t / 5000) * 5)) continue;
    const par = Math.round(g.t);
    if (!intoPits(g, land.pit) && no('pits')) continue;
    return { ...stage, par };
  }
  return null;
}

export function pool(kind = 'c', size = POOL) {
  const out = [];
  for (let n = 0; out.length < size && n < size * 40; n++) {
    const c = circuit(out.length, n, kind);
    if (c) out.push(c);
  }
  return out;
}

function write(list, day = false) {
  const lines = list.map(c => '  ' + JSON.stringify(c).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'") + ',');
  return day ? `/**
 * Drift: the circuits of the day (decision 20), generated by tools/generators/drift-tracks.mjs (do not
 * edit by hand: change the generator and run it), with the week's standards: three laps of about 30 s
 * for the autopilot (\`par\`, ms, the three laps). The day's circuit is for La Copa, Uno al día and
 * Duels; tracks.js loads this file only when a run needs it.
 */
export const DAILY = [
${lines.join('\n')}
];
` : `/**
 * Drift: the circuits of the weekly rotation, generated by tools/generators/drift-tracks.mjs (do not
 * edit by hand: change the generator and run it). Each one is closed, raced three times, about 30 s a
 * lap for the autopilot (\`par\`, ms, the three laps), and meets the standards written at the top of
 * the generator (docs/rally/core.md, section 4).
 */
export const CIRCUITS = [
${lines.join('\n')}
];
`;
}

if (import.meta.url === `file://${process.argv[1]}`) main();

function main() {
  const files = [[OUT, write(pool('c', POOL))], [OUT_DAY, write(pool('d', POOL_DAY), true)]];
  if (process.argv.includes('--check')) {
    const stale = files.filter(([f, text]) => { try { return readFileSync(f, 'utf8') !== text; } catch (_) { return true; } });
    console.log(!stale.length ? '✓ circuits.js and circuits-day.js are what the generator writes' : `✗ ${stale.map(([f]) => f.split('/').pop()).join(', ')} differ from the generator: run node tools/generators/drift-tracks.mjs`);
    process.exit(stale.length ? 1 : 0);
  }
  for (const [f, text] of files) { writeFileSync(f, text); console.log(`wrote ${f}`); }
}
