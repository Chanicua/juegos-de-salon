/**
 * Drift: animals that cross the road (the owner, 2026-11-28: «agrega un par de obstáculos como animales
 * cruzándose, pero que no sean un tremendo problema para el piloto»).
 *
 * Each circuit has two, placed once from its id: on a fairly straight stretch, where the driver sees
 * them coming, well away from the start, the gates, the forks, the ramps and the
 * narrow stretch. The setting chooses the animal: sheep in the meadow, deer in the forest, a fox on the
 * plain. One stands at the verge until the car comes within its `trigger` m, then walks across at its own
 * pace (in the middle of the road as a car at MEET_SPEED arrives) and stands on the far side. A car that meets it on the road loses a fifth of its speed and
 * the animal bolts off the road: no life lost, no penalty, no crash ring. Only closed circuits have them
 * (a test stage stays as it was built).
 *
 *   placeAnimals(track) → [{ s, x, y, h, side, kind, speed }]   at build time (engine.buildTrack)
 *   animalAt(track, a, state, tMs) → { x, y, h, moving, bolt }    where it is at the race clock
 *   animalsStep(g) → events                                       each step: start them, meet the car
 */
import { seeded } from './scenery.js';

/**
 * The car's speed, m/s, for which an animal reaches the middle of the road just as the car does: each
 * starts across that many seconds ahead (slower cars find it past the middle, faster ones near its verge).
 */
export const MEET_SPEED = 38;
/** How close the car must come to meet it, m. */
export const MEET = 1.7;
/** The share of the car's speed it keeps after meeting one. */
export const KEEP = 0.8;
/** The animals by setting: walking pace, m/s, and how far off the road's edge they stand, m. */
export const KINDS = { meadow: { kind: 'sheep', speed: 1.8, off: 3.5 }, forest: { kind: 'deer', speed: 3, off: 5 }, plain: { kind: 'fox', speed: 3.4, off: 4 } };
const BOLT = 9;   // m/s, running off after meeting the car
const FULL = 7;   // m, a road's usual width (engine's ROAD_WIDTH): none where it narrows
const SHORT = 1200;   // m: a lap shorter than this has one animal

/** Where a closed circuit's two animals (one on a short lap) stand, chosen once from its id; none on other stages. */
export function placeAnimals(track) {
  if (!track.loop) return [];
  const P = track.pts, L = track.length, rnd = seeded(`${track.id}:animals`);
  const K = KINDS[track.setting] || KINDS.meadow;
  const near = (s, list, d) => list.some(x => Math.abs(s - x) < d || Math.abs(s - x) > L - d);
  // A lap of about 30 s (the redesign A4, under SHORT m) has room for one, kept less far from things
  const short = L < SHORT, count = short ? 1 : 2, room = short ? 0.65 : 1;
  const avoid = [
    ...track.gates.map(g => [g.s, 60 * room]), ...track.ramps.map(r => [r.s, 120 * room]), [0, 160 * room],
  ];
  let bend = 1 / 80, apart = L / 5;   // the sharpest curve around it, the least gap between the two: eased once if a winding circuit has no room
  const clear = s => {
    if (avoid.some(([x, d]) => near(s, [x], d))) return false;
    if (track.branches.some(b => s > b.from - 50 && s < b.to + 50)) return false;
    // A fairly straight stretch 50 m before it and 16 m after, at least the usual width
    const i = Math.round(s / (P[1].s - P[0].s));
    const a = Math.max(0, i - 25), b = Math.min(P.length - 1, i + 8);
    for (let j = a; j <= b; j++) if (Math.abs(P[j].k) > bend || P[j].w < FULL - 0.5) return false;
    return true;
  };
  const out = [];
  for (let n = 0; n < count; n++) {
    for (let tries = 0; tries < 800; tries++) {
      if (tries === 400) { bend = 1 / 50; apart = L / 10; }
      const s = 200 * room + rnd() * (L - 400 * room);
      if (!clear(s) || out.some(o => Math.abs(o.s - s) < apart)) continue;
      const p = P.reduce((m, q) => (Math.abs(q.s - s) < Math.abs(m.s - s) ? q : m), P[0]);
      if (!clear(p.s)) continue;   // the road's own point, a metre off, must be clear too
      const speed = K.speed * (0.9 + rnd() * 0.2);
      out.push({ s: p.s, x: p.x, y: p.y, h: p.h, w: p.w, side: rnd() < 0.5 ? 1 : -1, kind: K.kind, speed, off: K.off, trigger: Math.round(MEET_SPEED * (K.off + p.w / 2) / speed) });
      break;
    }
  }
  return out.sort((a, b) => a.s - b.s);
}

/**
 * Where an animal is at the race clock: at its verge until it starts, walking across, then at the far
 * verge; after meeting the car, running off the road the way it was going, then gone.
 */
export function animalAt(a, st, tMs) {
  const reach = a.w / 2 + a.off, nx = -Math.sin(a.h), ny = Math.cos(a.h);   // the road's left
  const dir = -a.side;                                                       // it crosses toward this side
  let o = a.side * reach, moving = false, bolt = false;
  if (st && st.t0 != null) {
    const walked = Math.max(0, (Math.min(tMs, st.hitT ?? tMs) - st.t0) / 1000 * a.speed);
    o = a.side * reach + dir * Math.min(2 * reach, walked);
    moving = walked < 2 * reach;
    if (st.hitT != null) {
      const ran = (tMs - st.hitT) / 1000 * BOLT;
      o += dir * ran; bolt = true; moving = ran < 2 * reach + 10;
    }
  }
  return { x: a.x + nx * o, y: a.y + ny * o, h: a.h + (dir > 0 ? Math.PI / 2 : -Math.PI / 2), moving, bolt, o };
}

/** Each step: start an animal as the car comes near, and meet the car on the road. Returns the events. */
export function animalsStep(g) {
  const list = g.track.animals, car = g.car, events = [];
  if (!list?.length || g.mode !== 'play') return events;
  g.critters ||= list.map(() => ({ t0: null, hitT: null }));
  list.forEach((a, i) => {
    const st = g.critters[i];
    if (st.t0 == null) {
      let ahead = a.s - g.progress;
      if (g.track.loop && ahead < -g.track.length / 2) ahead += g.track.length;
      if (ahead > 0 && ahead < a.trigger) st.t0 = g.t;
      return;
    }
    if (st.hitT != null || car.air) return;
    const p = animalAt(a, st, g.t);
    if (Math.abs(p.o) > a.w / 2 + 0.5) return;                   // still off the road
    if (Math.hypot(car.x - p.x, car.y - p.y) > MEET) return;
    st.hitT = g.t;
    car.vx *= KEEP; car.vy *= KEEP;
    events.push({ type: 'animal', i, kind: a.kind, speed: car.speed });
  });
  return events;
}
