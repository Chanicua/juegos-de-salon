/**
 * Drift: the pace notes (the redesign, A1 «read the road», docs/rally/redesign.md). A rally co-driver
 * reads each bend before the driver sees it: its direction and how fast it goes, as a grade from 6
 * (nearly flat out) to 1 (a hairpin). Here the HUD shows the next bend about 2.5 s before the car
 * gets there, in both views, so a first-time player is never surprised by a bend.
 *
 * Pure: worked out once per track from its centreline (no DOM, no clock).
 *
 *   paceNotes(track) → [{ s, end, dir: 'L' | 'R', grade, tightens, then }]
 *
 * `s` and `end` are where the bend starts and ends along the lap (m); `tightens` when it closes up
 * after its first half (its tightest radius under 0.75 of its opening one); `then` when the next bend
 * follows within THEN m (a chicane: the HUD shows both).
 */

/** A point turns enough to count as a bend from this curvature (a 300 m radius): sweepers are not called. */
const BEND_K = 1 / 300;
/** A bend must turn this much in all to be called (radians): a long, gentle wave is not one. */
const BEND_TURN = 12 * Math.PI / 180;
/** Two bends this close (m) are read together: «4 L, then 3 R». */
export const THEN = 45;
/** The grades by the tightest radius (m): 6 from 150 m up … 1 under 24 m. */
export const GRADES = [[150, 6], [90, 5], [58, 4], [38, 3], [24, 2], [0, 1]];
export const gradeOf = r => GRADES.find(([min]) => r >= min)[1];

/** The pace notes of a track (its main road; a fork's other road rejoins it and is read as it). */
export function paceNotes(track) {
  const P = track.pts, out = [];
  let cur = null;
  const close = () => {
    if (cur && Math.abs(cur.turn) >= BEND_TURN) {
      const r = 1 / cur.kmax, open = 1 / Math.max(cur.kFirst, 1e-6);
      out.push({ s: Math.round(cur.s), end: Math.round(cur.end), dir: cur.turn > 0 ? 'L' : 'R', grade: gradeOf(r), tightens: r < open * 0.75 && gradeOf(r) < gradeOf(open) });
    }
    cur = null;
  };
  for (let i = 1; i < P.length; i++) {
    const p = P[i], k = p.k, ds = p.s - P[i - 1].s;
    const bending = Math.abs(k) >= BEND_K;
    // A bend ends where the road straightens or turns the other way
    if (cur && (!bending || Math.sign(k) !== Math.sign(cur.turn))) close();
    if (!bending) continue;
    if (!cur) cur = { s: p.s, end: p.s, turn: 0, kmax: 0, kFirst: 0, mid: null };
    cur.turn += k * ds; cur.end = p.s;
    cur.kmax = Math.max(cur.kmax, Math.abs(k));
    // Its opening: the tightest it gets in its first 40 % (filled as it goes; the bend's length is not known yet)
    cur.pts = (cur.pts || []); cur.pts.push(Math.abs(k));
    cur.kFirst = Math.max(...cur.pts.slice(0, Math.max(1, Math.ceil(cur.pts.length * 0.4))));
  }
  close();
  // On a circuit a bend may run through the start line: the last and the first are one
  if (track.loop && out.length > 1) {
    const a = out[0], z = out.at(-1);
    if (a.s <= P[1].s + 0.5 && z.end >= P.at(-1).s - 0.5 && a.dir === z.dir) {
      out.shift();
      z.end = a.end + track.length; z.grade = Math.min(z.grade, a.grade); z.tightens ||= a.tightens;
    }
  }
  out.forEach((n, i) => {
    const next = out[(i + 1) % out.length];
    const gap = i + 1 < out.length ? next.s - n.end : track.loop ? next.s + track.length - n.end : Infinity;
    n.then = out.length > 1 && gap <= THEN;
  });
  return out;
}

/**
 * The notes to show with the car at `progress` m along the lap at `speed` m/s: the next bend when it is
 * within `lead` s of travel (at least MIN_AHEAD m away), and the one after it if it follows at once.
 * While the car is in a bend that note stays until its end. Returns [] when nothing is near.
 */
export const LEAD = 2.5, MIN_AHEAD = 60;
export function notesAhead(notes, progress, speed, length, loop = true) {
  if (!notes.length) return [];
  const reach = Math.max(MIN_AHEAD, speed * LEAD);
  const ahead = n => { let d = n.s - progress; if (loop && d < -length / 2) d += length; return d; };
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i], d = ahead(n);
    // In it (till its end) or coming up within reach
    const inside = d <= 0 && progress <= n.end + (loop && n.end > length && progress < n.s ? length : 0);
    if ((d > 0 && d <= reach) || inside) return n.then ? [n, notes[(i + 1) % notes.length]] : [n];
  }
  return [];
}

/** How far a grade's arrow turns (degrees): 6 a gentle bend … 1 a hairpin turning back on itself. */
const ARROW_TURN = { 6: 30, 5: 55, 4: 80, 3: 105, 2: 135, 1: 170 };
/**
 * A note's arrow as an SVG path in a 48 × 48 box: a road leaving the bottom, bending left or right as
 * far as its grade turns, with a head. The same drawing for every language (the grade is a number).
 */
export function arrowPath(dir, grade) {
  const turn = ARROW_TURN[grade] * Math.PI / 180, side = dir === 'L' ? -1 : 1, r = 11;
  let x = 24 - side * r * (1 - Math.cos(turn)) / 2, y = 44;
  const pts = [[x, y]];
  y -= 14; pts.push([x, y]);
  // The arc: its centre to the side the road turns to
  const cx = x + side * r, cy = y, steps = 10;
  for (let i = 1; i <= steps; i++) { const a = turn * i / steps; pts.push([cx - side * r * Math.cos(a), cy - r * Math.sin(a)]); }
  // The head: a triangle on the heading at the arc's end, as wide as WIDE either side of it
  const [ex, ey] = pts.at(-1), hx = Math.sin(turn) * side, hy = -Math.cos(turn), WIDE = 6;
  const f = n => n.toFixed(1);
  const line = 'M' + pts.map(([a, b]) => `${f(a)} ${f(b)}`).join(' L');
  const head = `M${f(ex + hx * 7)} ${f(ey + hy * 7)} L${f(ex + hy * WIDE)} ${f(ey - hx * WIDE)} L${f(ex - hy * WIDE)} ${f(ey + hx * WIDE)} Z`;
  return { line, head };
}
