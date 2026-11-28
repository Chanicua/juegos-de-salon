/**
 * Drift: after the finish line (the owner, 2026-11-28: «una animación de fin de carrera al terminar que
 * cambie el ángulo de la cámara y haga que el auto pare junto a un grupo de gente técnica, como un
 * hangar de pits al lado de la pista»).
 *
 * Past the line the engine keeps running in its 'done' mode; on a circuit with pits (scenery.js
 * `people().pit`) this driver takes the wheel: it eases the car to the pits' side of the road and
 * brakes it to a stop beside the crew, whatever speed it crossed the line at. Both scenes then swing
 * their camera round, slowly, to look at the car and the crew from across the road; the result shows
 * once the car stands still (game.js).
 *
 *   park(g, pit) → input           each step after the finish (the engine obeys it: `park: true`)
 *   parked(g, pit) → bool          the car has stopped by the pits
 *   left(g, pit) → m               how far the stop is ahead of the car along the road
 *   SWING, SWING_M                 the cameras' turn: at least s, over the last m before the pits
 */
import { TUNING } from './engine.js';

/** How long the cameras take to swing round to the pits, s. */
export const SWING = 2.6;
/** The road before the pits over which the cameras swing round to them, m. */
export const SWING_M = 75;
/** The braking the driver aims for, m/s² (the engine's brake is stronger: it keeps a margin). */
const EASE = 8;
/** The least speed it rolls in at, m/s, so a slow finish still reaches the pits soon. */
const CRUISE = 20;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** The road ahead of the car to the stop, m (negative once past it). */
export function left(g, pit) {
  const P = g.track.pts, here = P[g.idx].s, L = g.track.length;
  let d = pit.s - here;
  if (d < -L / 2) d += L;
  if (d > L / 2) d -= L;
  // The last metres from the car itself, not from the nearest road point (2 m apart)
  const ahead = (pit.stop.x - g.car.x) * Math.cos(pit.h) + (pit.stop.y - g.car.y) * Math.sin(pit.h);
  return Math.abs(d) < 8 ? ahead : d;
}

/** The input that brings the car to the pits and stops it there. */
export function park(g, pit) {
  const car = g.car, P = g.track.pts, v = car.speed, rem = left(g, pit);
  // Toward a point ahead on the road, shifted to the pits' side (the stop's own offset)
  const off = pit.side * (pit.w / 2 - 1.5);
  const n = P.length, j = (g.idx + Math.max(3, Math.round((5 + v * 0.45) / 2))) % n;
  const q = P[g.track.loop ? j : Math.min(n - 1, j)];
  const tx = q.x - Math.sin(q.h) * off, ty = q.y + Math.cos(q.h) * off;
  const err = wrap(Math.atan2(ty - car.y, tx - car.x) - car.h);
  const steer = clamp(-err * 2.2, -1, 1);
  // The speed it may have here to stop in what is left, braking at EASE, and to take the bends before
  // the pits without sliding (at most the grip of gravel, wet or not, with a margin)
  let may = Math.sqrt(2 * EASE * Math.max(0, rem - 0.4));
  const grip = Math.min(TUNING.gripGravel, TUNING.gripAsphalt) * 0.85, here = g.idx;
  for (let k = 1; k * 2 < Math.min(rem, 120); k++) {
    const p = P[(here + k) % n], bend = Math.abs(p.k);
    if (bend > 1e-4) may = Math.min(may, Math.sqrt(grip / bend + 2 * EASE * k * 2));
  }
  if (rem < 0.4 || v > may + 0.3) {
    return { steer, throttle: 0, brake: rem < 0.4 ? 1 : clamp((v - may) / 3 + v * v / (2 * Math.max(0.5, rem) * TUNING.brake), 0.15, 1), handbrake: false, park: true };
  }
  // Too slow to get there: roll on gently
  return { steer, throttle: v < Math.min(CRUISE, may) - 1 ? 0.5 : 0, brake: 0, handbrake: false, park: true };
}

/** The car stands still by the pits (or, past them, wherever it stopped). */
export const parked = (g, pit) => g.car.speed < 0.3 && left(g, pit) < 3;
