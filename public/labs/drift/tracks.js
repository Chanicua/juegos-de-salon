/**
 * Drift: the stages, as data (docs/rally/core.md, section 4). A stage is a list of pieces the engine
 * expands into a centreline (`buildTrack` in engine.js); nothing here is computed.
 *
 *   ['S', length]                 a straight, in metres
 *   ['L', radius, degrees]        an arc turning left
 *   ['R', radius, degrees]        an arc turning right
 *
 * and, on top of the pieces (the owner, 2026-11-27):
 *
 *   forks: [{ from, to, side, offset, surface }]   a second road from `from` to `to` m that bulges
 *          `offset` m to the left (L) or right (R) and meets the main one again: the player picks;
 *          on its own `surface` if it has one, else the main road's
 *   ramps: [{ s } | { fork, u }]   a ramp at `s` m on the main road, or a share `u` along fork n
 *   pads:  [{ s } | { fork, u }]   a boost pad, the same way
 *   narrow: [{ from, to }]           the road narrows to NARROW m (engine.js) between `from` and `to` m
 *   zones: [{ from, to, surface }]   the road changes surface between `from` and `to` m (gravel, asphalt)
 *   weather: 'wet'                   the whole stage holds less (wet asphalt, mud)
 *
 *   loop: true                       a closed circuit: the pieces turn 360° and end where they start, and
 *                                    the finish is the start line
 *
 * A gate inside a fork stands across both roads (`gate.alt` on the branch), so both pass the same gates.
 *
 * The real ones are circuits raced three times, about 30 s a lap (the redesign A4; about a minute, once,
 * until then), generated with their standards by tools/generators/drift-tracks.mjs into circuits.js,
 * one a week for everyone (decision 7), and into circuits-day.js, one a day (decision 20). Only the
 * three-gate test stage (the e2e script, `?test`) is written by hand.
 */
import { CIRCUITS } from './circuits.js';
import { MERCER } from './mercer.js';
import { ZONA_SEMANA } from '../../assets/js/records.js';

export const TRACKS = {
  ...Object.fromEntries(CIRCUITS.map(c => [c.id, c])),
  // Traced from a real shore (the owner, 2026-11-28): tools/generators/drift-mercer.mjs
  mercer: MERCER,
  // About 12 seconds for the autopilot: three gates, two gentle bends
  test: {
    id: 'test', gates: 3, surface: 'gravel', setting: 'meadow',
    pieces: [['S', 50], ['R', 60, 45], ['S', 40], ['L', 50, 60], ['S', 70]],
    ramps: [{ s: 200 }],
  },
};

/** The weekly rotation: the generated pool, in its order. */
export const ROTATION = CIRCUITS.map(c => c.id);

/** The circuits the lab's 🔧 panel offers: the pool, then the traced ones (the test stage is only for `?test`). */
export const STAGES = [...ROTATION, MERCER.id];

/** The day of a moment, counted from 1970, as it is where the Rankings' week starts (`ZONA_SEMANA`, records.js). */
export function dayOf(ms, tz = ZONA_SEMANA) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(ms)).filter(x => x.type !== 'literal').map(x => [x.type, Number(x.value)]));
  return Date.UTC(p.year, p.month - 1, p.day) / 864e5;
}

/**
 * The week of a moment, counted from 1970: weeks start on Monday at midnight where the Rankings'
 * week starts (`ZONA_SEMANA`, records.js), so a week's table holds one circuit.
 */
export const weekOf = (ms, tz = ZONA_SEMANA) => Math.floor((dayOf(ms, tz) + 3) / 7);   // 1970-01-01 was a Thursday

/** The n-th of a list, round and round. */
const turn = (n, list) => list[((n % list.length) + list.length) % list.length];

/** The circuit everyone drives in the week of `ms` (decision 7: one a week, the pool in turn). */
export const circuitFor = ms => turn(weekOf(ms), ROTATION);

/**
 * The circuit of the day (decision 20): one of the day's pool (circuits-day.js) in turn, the same for
 * everyone, for La Copa, Uno al día and Duels. The pool is loaded only when a run needs it: `loadDay`
 * adds it to TRACKS and says the day's circuit.
 */
export const circuitOfDay = (ms, list) => turn(dayOf(ms), list).id;
export async function loadDay(ms = Date.now()) {
  const { DAILY } = await import('./circuits-day.js');
  for (const c of DAILY) TRACKS[c.id] ??= c;
  return circuitOfDay(ms, DAILY);
}

/** The stage a run plays without a choice: this week's circuit. */
export const DEFAULT_TRACK = 'week';
