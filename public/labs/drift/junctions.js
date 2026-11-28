/**
 * Drift: where gravel meets asphalt, the dirt the cars carry over (the owner, 2026-11-28: «revisa todas
 * las intersecciones de pistas para que las transiciones se vean naturales, por ejemplo marcas de tierra
 * cuando tierra y asfalto se unen»).
 *
 * Every place a road changes surface (a stretch of a circuit, a fork of the other surface leaving or
 * joining the main road) gets, on its asphalt side: loose patches of dirt that thin out over about 25 m,
 * thicker the nearer the join, and two dirty wheel tracks that fade out over 40 m; and across the join
 * itself a ragged edge of gravel spilling onto the asphalt, so the two surfaces never meet on a straight
 * line. Worked out once per track from its id (the same for everyone and every frame), drawn by both
 * scenes: as filled ellipses from above, as flat patches a hair over the road in 3D.
 *
 *   dirtMarks(track) → [{ x, y, h, rx, ry, a, e, track: bool }]   rx along the road, ry across, a opacity
 */
import { seeded } from './scenery.js';

const SPREAD = 25, TRACKS = 40;
const cache = new WeakMap();

/** The surface changes of every road: { P, i, dir } where P[i] is the last point before the asphalt side begins (dir +1) or ends (dir −1). */
function joins(track) {
  const out = [];
  const roads = [track.pts, ...(track.branches || []).map(b => b.pts)];
  roads.forEach(P => {
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i].sf, b = P[i + 1].sf;
      if (a === b) continue;
      if (b === 'asphalt') out.push({ P, i: i + 1, dir: 1 });
      else if (a === 'asphalt') out.push({ P, i, dir: -1 });
    }
  });
  // A fork of another surface than the main road where it leaves and where it joins
  for (const b of track.branches || []) {
    const P = b.pts, first = P[0], last = P[P.length - 1];
    const mainAt = p => track.pts[Math.max(0, Math.min(track.pts.length - 1, p.i ?? 0))]?.sf;
    for (const [p, k, dir] of [[first, 0, 1], [last, P.length - 1, -1]]) {
      const here = p.sf, there = mainAt(p);
      if (!there || here === there) continue;
      // The asphalt side: the fork itself, or the main road beyond where the fork leaves it or joins it
      if (here === 'asphalt') out.push({ P, i: k, dir });
      else {
        const M = track.pts, j = Math.max(0, Math.min(M.length - 1, p.i ?? 0));
        out.push({ P: M, i: j, dir: k === 0 ? -1 : 1, fork: true });
      }
    }
  }
  return out;
}

export function dirtMarks(track) {
  if (cache.has(track)) return cache.get(track);
  const rnd = seeded(`${track.id}:dirt`), marks = [];
  for (const { P, i, dir } of joins(track)) {
    const step = Math.max(0.5, (P[1]?.s ?? 2) - (P[0]?.s ?? 0));
    // Along the asphalt side, point by point
    for (let k = 0; k * step < TRACKS; k++) {
      const p = P[i + dir * k];
      if (!p) break;
      const d = k * step, nx = -Math.sin(p.h), ny = Math.cos(p.h), half = p.w / 2;
      // Loose patches, fewer and fainter further on
      const near = Math.max(0, 1 - d / SPREAD);
      const n = Math.round((near * near) * 6 + (rnd() < near ? 1 : 0));
      for (let m = 0; m < n; m++) {
        const o = (rnd() * 2 - 1) * (half - 0.3), along = (rnd() - 0.5) * step;
        const r = 0.25 + rnd() * (0.5 + 0.9 * near);
        marks.push({ x: p.x + nx * o + Math.cos(p.h) * along, y: p.y + ny * o + Math.sin(p.h) * along, h: p.h + (rnd() - 0.5) * 0.8,
          rx: r * (1 + rnd()), ry: r * (0.5 + rnd() * 0.5), a: 0.18 + 0.45 * near * rnd() + 0.1, e: p.e || 0, track: false });
      }
      // Two dirty wheel tracks, each side of the middle, fading out
      const fade = 1 - d / TRACKS;
      if (fade > 0.05) for (const o of [-1.6, -0.6, 0.6, 1.6]) {
        if (rnd() < 0.25 * (1 - fade)) continue;
        marks.push({ x: p.x + nx * (o + (rnd() - 0.5) * 0.15), y: p.y + ny * (o + (rnd() - 0.5) * 0.15), h: p.h, rx: step * 0.6, ry: 0.16 + rnd() * 0.06, a: 0.32 * fade, e: p.e || 0, track: true });
      }
    }
    // The ragged edge: gravel spilling over the join, both ways a little
    const p0 = P[i];
    if (!p0) continue;
    const nx = -Math.sin(p0.h), ny = Math.cos(p0.h);
    for (let m = 0; m < 14; m++) {
      const o = (rnd() * 2 - 1) * (p0.w / 2), along = dir * (rnd() * 2.5 - 0.6);
      const r = 0.4 + rnd() * 0.9;
      marks.push({ x: p0.x + nx * o + Math.cos(p0.h) * along, y: p0.y + ny * o + Math.sin(p0.h) * along, h: p0.h + (rnd() - 0.5),
        rx: r, ry: r * (0.6 + rnd() * 0.4), a: 0.75, e: p0.e || 0, track: false });
    }
  }
  cache.set(track, marks);
  return marks;
}
