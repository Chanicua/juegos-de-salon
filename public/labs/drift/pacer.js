/**
 * Drift: simulated drivers (the owner, 2026-11-27), shared by the calibration
 * (tools/generators/drift-humans.mjs, which says how they were made and solved) and by the game: the
 * pace driver's ghost (`pacerGhost`, the owner: «un piloto fantasma … que simule una carrera
 * intermedia para que el usuario la pueda seguir») is the intermediate driver's lap of the circuit,
 * driven at the start of a run through the real engine and recorded as a ghost (ghost.js).
 * Pure and seeded: the same circuit and tuning give everyone the same pace driver.
 */
import * as E from './engine.js';
import { seeded } from './scenery.js';
import { curve as gameCurve, SIMPLE_BRAKE, SIMPLE_TAP, SIMPLE_PULL } from './input.js';
import { recorder } from './ghost.js';

/**
 * The drift (the redesign, A2: the drift charges a turbo): into a bend tighter than `r` m at more than
 * `speed` m/s, a driver who knows how flicks the handbrake for `s` s (a second finger), slides through
 * it on the throttle and fires the turbo out of it. The expert and the intermediate do; the novice
 * drives round on the grip.
 */
/** How far past a jump's end (m) the car is still in the air at speed. */
const AIR_PAST = 20;
export const FLICK = { s: 0.15, r: 60, speed: 15, ahead: 6, dare: 0.5, edge: 0.4 };
/** What a person brings (not what they choose). */
export const LEVELS = {
  expert: { delay: 0.16, hand: 1400, shake: 3, look: 0.5, guess: 0.8, flick: FLICK.s },
  intermediate: { delay: 0.24, hand: 900, shake: 6, look: 0.45, guess: 0.65, flick: 0 },
  novice: { delay: 0.34, hand: 600, shake: 10, look: 0.4, guess: 0.5, flick: 0 },
};
/** The expert's own pace: brave, not perfect. */
export const EXPERT_PACE = { grip: 0.78, top: 1 };
/**
 * The pace each level was solved to drive at (a share of the grip and of the top speed), per view, for
 * the lap times asked for: what drift-humans.test.mjs holds the game to. Solve them again with this
 * tool when the car or the circuits change, and write them here.
 */
export const PACES = { '2d': { intermediate: 0.47, novice: 0.34 }, '3d': { intermediate: 0.47, novice: 0.33 } };
/** The same with Pro, the wheel and pedal (drift-humans.mjs --pro): the pace ghosts drive Simple, the default. */
export const PRO_PACES = { '2d': { intermediate: 0.45, novice: 0.31 }, '3d': { intermediate: 0.46, novice: 0.316 } };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const DEG = Math.PI / 180;
/** The thumb's offset that gives `y` through a rising curve on [−1, 1] (bisection: any curve works). */
const inverse = (f, y) => { let lo = -1, hi = 1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (f(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; };

/**
 * A driver: a function of g that returns the input, as the controls would read it. `reach` is the
 * thumb's travel for full lock (px); `scheme` 'simple' (a finger held drives and steers, a second brakes
 * and drifts), 'wheel' (a thumb steering, the other on the pedal) or 'stick' (one thumb: sideways
 * steers, up accelerates, down brakes).
 */
export function driver({ delay, hand, shake, look, guess = 0, flick = 0 }, pace, { reach, seed = 'h', scheme = 'wheel', curve = gameCurve }) {
  const rnd = seeded(seed);
  const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / Math.SQRT1_2 / 1.0; };
  const lag = Math.max(1, Math.round(delay / E.STEP));
  const queue = [];
  let thumb = 0, wobble = 0, hbUntil = -1, inBend = false, landed = -1, tapUntil = -1, holdUntil = -1;
  return g => {
    const T = E.TUNING, car = g.car, P = g.track.pts, n = P.length;
    // What they would do now, from what they see now (it reaches the thumb `delay` later)
    const v = car.speed;
    const ahead = 6 + v * look;
    const at = i => P[g.track.loop ? ((i % (n - 1)) + (n - 1)) % (n - 1) : Math.min(n - 1, i)];
    const target = at(g.idx + Math.round(ahead / E.SAMPLE));
    // Aimed from where they guess the car will be when the thumb answers (its path bent by its yaw)
    // (along where the car goes: in a drift its nose points elsewhere, as the 3D camera knows)
    const head = E.travelOf(car), yaw = wrap(car.h - car.ph) / E.STEP, lead = delay * guess;
    const ph = head + yaw * lead, px = car.x + car.vx * lead, py = car.y + car.vy * lead;
    const err = wrap(Math.atan2(target.y - py, target.x - px) - ph);
    const lock = (T.lockSlow + (T.lockFast - T.lockSlow) * clamp(v / T.lockSpeed, 0, 1)) * DEG;
    // Where the thumb must go for that steering, through the controls' curve
    // Pure pursuit: the wheel angle that bends the car's path through the point they aim at
    const dist = Math.hypot(target.x - px, target.y - py) || 1, wheel = Math.atan(2 * T.wheelbase * Math.sin(err) / dist);
    const want = inverse(curve, clamp(-wheel / lock, -1, 1)) * reach;
    // How fast they dare: the bends ahead at their share of the grip, braking in time; their share of the top
    const reachAhead = Math.round((v * v / (2 * T.brake) + 25) / E.SAMPLE);
    let limit = E.topOf(car.surface === 'off' ? 'off' : P[g.idx].sf) * pace.top;
    // (a jump on the way is road they cannot brake on: in the air the tyres do nothing; it counts
    // from its start to a little past its end, where the car lands)
    const here = P[g.idx].s, air = (g.track.relief || []).filter(f => f.kind === 'crest' || f.kind === 'whoops')
      .map(f => [f.from, f.from + f.len + AIR_PAST]).filter(([, b]) => b > here);
    // (and they look past a jump on the way, as far as it throws the car)
    const flight = air.filter(([a0]) => a0 < here + reachAhead * E.SAMPLE).reduce((d, [a0, b0]) => d + b0 - Math.max(a0, here), 0);
    for (let i = g.idx; i < g.idx + reachAhead + Math.round(flight / E.SAMPLE); i++) {
      const p = at(i), k = Math.abs(p.k);
      if (!k) continue;
      // (a bend they drift: their share of the drift's grip, which corners a little tighter)
      const vmax = Math.sqrt(E.gripOf(p.sf) * pace.grip * (flick && k > 1 / FLICK.r ? 1 + (T.driftGrip - 1) * FLICK.dare : 1) / k), to = here + (i - g.idx) * E.SAMPLE;
      const dist = air.reduce((d, [a0, b0]) => d - Math.max(0, Math.min(b0, to) - Math.max(a0, here)), to - here);
      limit = Math.min(limit, Math.sqrt(vmax * vmax + 2 * T.brake * 0.6 * dist));
    }
    // Against the forward speed: nobody holds the brake into reverse by mistake (they let go as it stops)
    // (in a drift, the speed it goes, not along its nose: that one reads 6 % slow at 20°)
    const vf = car.drifting ? car.speed : car.vx * Math.cos(car.h) + car.vy * Math.sin(car.h), over = vf - limit;
    // (coasting a little too fast: with Simple there is no lifting off while steering, so past 0.75 m/s too fast they brake)
    const pedal = over > 1.5 ? { throttle: 0, brake: clamp(over / 5, 0.3, 1) } : over > 0 ? { throttle: 0, brake: 0, coast: over > 0.75 } : { throttle: 1, brake: 0 };
    // The flick: entering a tight bend at speed, the handbrake for a moment, on the throttle
    const bend = Math.abs(at(g.idx + Math.round(FLICK.ahead / E.SAMPLE)).k) > 1 / FLICK.r;
    // (from a fair place on the road: not from its edge, where a chicane's last bend left them)
    if (flick && bend && !inBend && v > FLICK.speed && Math.abs(g.side) < P[g.idx].w / 2 * FLICK.edge) hbUntil = g.t + flick * 1000;
    inBend = bend;
    const hb = g.t < hbUntil;
    queue.push({ want, ...(hb ? { throttle: 1, brake: 0 } : pedal), hb });
    const act = queue.length > lag ? queue.shift() : { want: 0, throttle: 0, brake: 0, hb: false };
    // The thumb travels toward where they want it, no faster than their hand, wobbling as it goes
    const step = hand * E.STEP;
    thumb += clamp(act.want - thumb, -step, step);
    wobble += (-wobble / 0.35 + gauss() * shake * Math.sqrt(2 / 0.35) / Math.sqrt(E.STEP)) * E.STEP;
    const steer = curve(clamp((thumb + wobble) / reach, -1, 1));
    if (scheme === 'simple') {
      // Simple: the finger held drives on; to slow down a second finger, held; to flick into a drift, a
      // tap of it (input.js)
      // (to brake they hold it down longer than a tap, and no shorter than they take to react: only the
      // flick is a tap)
      const braking = act.brake > 0 || (act.throttle === 0 && act.coast);
      if (braking && landed < 0) holdUntil = g.t + Math.max(SIMPLE_TAP + 0.05, delay) * 1000;
      const second = act.hb || braking || g.t < holdUntil;
      if (!second && landed >= 0 && g.t - landed < SIMPLE_TAP * 1000) tapUntil = g.t + SIMPLE_PULL * 1000;
      landed = second ? (landed < 0 ? g.t : landed) : -1;
      return { steer, throttle: second ? 0 : 1, brake: second ? SIMPLE_BRAKE : 0, handbrake: g.t < tapUntil, onPurpose: true };
    }
    if (scheme === 'stick') {
      // One thumb: the same wobble moves it up and down too, through the stick's dead zone
      const up = act.throttle ? 0.82 : act.brake ? -(0.12 + 0.7 * act.brake) : 0;
      const dy = up + wobble * 0.5 / reach;
      return { steer, throttle: clamp((dy - 0.12) / 0.7, 0, 1), brake: clamp((-dy - 0.12) / 0.7, 0, 1), handbrake: !!act.hb };
    }
    return { steer, throttle: act.throttle, brake: act.brake, handbrake: !!act.hb };
  };
}

/**
 * The pace driver's lap of `track` (armed with its solids) as a ghost marked `sim`, with the engine's
 * TUNING as it stands (the view's own); null if it did not finish clean. About 10 000 steps.
 */
export function pacerGhost(track, { view = '2d', reach = 75, scheme = 'simple', level = 'intermediate' } = {}) {
  // The expert drives at its own pace; the others at the pace solved for their lap times
  const m = PACES[view]?.[level] ?? PACES['2d'].intermediate;
  const pace = level === 'expert' ? EXPERT_PACE : { grip: EXPERT_PACE.grip * m, top: m };
  const drive = driver(LEVELS[level], pace, { reach, scheme, seed: `pacer:${level === 'intermediate' ? '' : level + ':'}${track.id}` });
  const g = E.newGame({ track }), rec = recorder();
  for (let i = 0; i < 120 * 240 && g.mode !== 'done'; i++) {
    E.step(g, drive(g)); g.events.length = 0;
    if (E.needsReset(g)) E.reset(g);
    rec.add(g);
  }
  const ghost = rec.ghost(g);
  // The expert may knock a tree (it is brave, not perfect: the calibration allows it); nobody may miss a gate
  return ghost && !g.missed && (level === 'expert' || !g.car.hits.length) ? { ...ghost, sim: level } : null;
}

/**
 * A circuit's medals (the owner, 2026-11-28, option B): gold at the expert's lap, bronze at the
 * intermediate's, silver halfway between, as times that count (ms). Null if a driver did not finish.
 */
export function medalsOf(expert, intermediate) {
  if (!expert || !intermediate) return null;
  const gold = Math.min(expert.time, intermediate.time), bronze = Math.max(expert.time, intermediate.time);
  return { gold, silver: Math.round((gold + bronze) / 2), bronze };
}

/** The medal a time that counts earns: 'gold', 'silver', 'bronze' or null. */
export const medalFor = (ms, medals) => !medals ? null : ms <= medals.gold ? 'gold' : ms <= medals.silver ? 'silver' : ms <= medals.bronze ? 'bronze' : null;
