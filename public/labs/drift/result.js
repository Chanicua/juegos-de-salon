/**
 * Drift: what the result adds to the time (the redesign A6), pure so it is tested on its own.
 *
 *   scoreOf(ms, medals)            0…100 against par: 100 at the gold time or under it, 70 at bronze,
 *                                  and 30 points less for every gold-to-bronze gap past it, down to 0
 *                                  (one number La Copa can add up later; none without medals)
 *   sectors(track, splits, ghost)  one mark per gate passed, lap by lap: how the stretch up to it went
 *                                  against the ghost raced (the player's record, or the intermediate's):
 *                                  'ahead' (as fast or faster), 'close' (under CLOSE_MS slower), 'behind',
 *                                  or 'miss' (the gate missed); null without a ghost
 *   squares(marks)                 the marks as lines of 🟩 🟨 🟥, one line per lap (for the share)
 */
import { gapAt } from './ghost.js';

/** How much slower a stretch can be and still count as close (ms). */
export const CLOSE_MS = 300;
export const SQUARE = { ahead: '🟩', close: '🟨', behind: '🟥', miss: '🟥' };

export function scoreOf(ms, medals) {
  if (!medals) return null;
  if (ms <= medals.gold) return 100;
  const k = (ms - medals.gold) / Math.max(1, medals.bronze - medals.gold);
  return Math.max(0, Math.round(100 - 30 * k));
}

/** Where (m along the race) gate `i` of the run is: a lap's last gate is its line, at the lap's end. */
const gateAt = (track, i) => {
  const n = track.gates.length, lap = Math.floor(i / n), k = i % n;
  return lap * track.length + (k === n - 1 ? track.length : Math.min(track.gates[k].s, track.length));
};

export function sectors(track, splits, ghost) {
  if (!ghost || !splits?.length) return null;
  const n = track.gates.length, laps = [];
  let mine0 = 0, theirs0 = 0;
  splits.forEach((mine, i) => {
    const lap = Math.floor(i / n);
    (laps[lap] ||= []);
    if (mine == null) { laps[lap].push('miss'); return; }
    // The ghost's own time at that gate, or (a ghost kept before it had them, or a gate it missed) read off its poses
    const gap = typeof ghost.gates?.[i] === 'number' ? -ghost.gates[i] / 1000 : gapAt(ghost, gateAt(track, i), 0);
    if (gap === null) { laps[lap].push('ahead'); mine0 = mine; return; }
    const theirs = -gap * 1000, d = (mine - mine0) - (theirs - theirs0);
    laps[lap].push(d <= 0 ? 'ahead' : d < CLOSE_MS ? 'close' : 'behind');
    mine0 = mine; theirs0 = theirs;
  });
  return laps;
}

export const squares = marks => (marks || []).map(lap => lap.map(m => SQUARE[m]).join('')).join('\n');
