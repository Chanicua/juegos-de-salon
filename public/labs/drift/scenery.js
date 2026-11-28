/**
 * Drift: the settings and their scenery (docs/rally/path-1-top-down.md, "The scene"). What the scene
 * draws around the road, and nothing the engine reads: no prop is solid, so the physics stays flat.
 *
 * A setting is a palette and the props that grow in it. Three, as the plan asks:
 *
 *   meadow  a green meadow by day, on gravel
 *   forest  a burnt forest at sunset, on gravel: dead trees, stumps, long warm shadows
 *   plain   a plain at dusk, on asphalt: bushes, hay bales, rocks, a blue tint
 *
 * The props come from a seeded generator fed by the stage's id and the setting, so everyone sees the
 * same trees on the same stage (the scene's own random, never the engine's: it decides nothing a
 * time depends on). They are kept off the road and its shoulder, and stored in a coarse grid so the
 * scene draws only the cells in view.
 *
 * And the people (the owner, 2026-11-27: «agregar gente y gradas»): a crowd on the outside of every
 * tight bend, behind a row of straw bales (the bales are solid, the people are not: the car meets the
 * bales first), and a grandstand by the start and another by the finish. The same for every setting.
 */

/** Every colour of a setting, declared once (DESIGN.md §4: what is drawn inside the canvas is the game's). */
/** The drift's levels' colours, for both scenes (none yet, 1, 2, 3): its sparks and its turbo's flame, as the HUD's gauge (style.css: cyan, orange, purple). */
export const DRIFT_COLOURS = ['#fff4d6', '#2ee6d6', '#ff7a1a', '#8a4dff'];

export const SETTINGS = {
  meadow: {
    ground: '#3f6b34', patches: ['rgba(90, 140, 70, 0.16)', 'rgba(40, 80, 35, 0.18)', 'rgba(140, 150, 80, 0.14)'],
    shoulder: '#7a6a4a', road: '#b59d72', ruts: 'rgba(120, 96, 64, 0.28)', lines: null, centre: null,
    shadow: 'rgba(10, 30, 10, 0.35)', sun: [0.55, -0.45],
    trees: [['#2e5a26', '#3f7532', '#5a9444'], ['#28502a', '#356b38', '#4f8a4d'], ['#3a5e22', '#4e7a2c', '#6c9a3c']],
    bush: ['#4d7d36', '#66984a'], rock: ['#8f8b80', '#b3afa4'], hay: null, dead: null,
    props: { tree: 0.55, bush: 0.3, rock: 0.15 }, density: 1,
    dust: [205, 185, 140], tint: null, tyre: 'rgba(70, 52, 32, A)',
  },
  forest: {
    ground: '#3a2c21', patches: ['rgba(20, 14, 10, 0.25)', 'rgba(120, 110, 100, 0.14)', 'rgba(90, 60, 35, 0.2)'],
    shoulder: '#6b5238', road: '#b8946a', ruts: 'rgba(110, 80, 52, 0.3)', lines: null, centre: null,
    shadow: 'rgba(20, 8, 0, 0.45)', sun: [1.5, -0.35],
    trees: null, bush: ['#4a3b22', '#6a5530'], rock: ['#6f665c', '#968a7a'], hay: null,
    dead: { trunk: '#1d1712', branch: '#2b221b', ember: '#c8642a' },
    props: { dead: 0.6, stump: 0.2, rock: 0.2 }, density: 1.2,
    dust: [190, 150, 110], tint: 'rgba(255, 120, 40, 0.13)', tyre: 'rgba(30, 20, 12, A)',
  },
  plain: {
    ground: '#556238', patches: ['rgba(120, 120, 60, 0.16)', 'rgba(50, 65, 35, 0.18)', 'rgba(150, 140, 90, 0.14)'],
    shoulder: '#77705c', road: '#4a4a50', ruts: null, lines: 'rgba(245, 245, 240, 0.8)', centre: 'rgba(255, 214, 90, 0.85)',
    shadow: 'rgba(10, 10, 30, 0.4)', sun: [-1.1, -0.7],
    trees: null, bush: ['#566b32', '#73884a'], rock: ['#8a857a', '#aaa596'], hay: ['#c9a54a', '#a7843a'], dead: null,
    props: { bush: 0.5, hay: 0.25, rock: 0.25 }, density: 0.75,
    dust: [150, 150, 150], tint: 'rgba(40, 40, 120, 0.22)', tyre: 'rgba(20, 20, 24, A)',
  },
};
export const SETTING_NAMES = Object.keys(SETTINGS);

/** The crowd's colours, the same in every setting: shirts, skin, hair, caps, flags, the straw bales, the grandstands. */
export const CROWD = {
  shirts: ['#ff2e88', '#ffd23f', '#3ad1ff', '#ffffff', '#ff7a1a', '#7ee06a', '#b38cff', '#e8443a'],
  skin: ['#f1c9a5', '#d9a47a', '#a8724c', '#6e4a32'],
  hair: ['#2a1e16', '#5a3a22', '#c8a060', '#1a1a1a', '#8a8a8a'], caps: ['#e8443a', '#ffffff', '#1c1c22', '#3ad1ff', '#ffd23f'],
  flags: ['#ff2e88', '#ffd23f', '#3ad1ff', '#7ee06a'],
  bale: ['#d8b860', '#b8963e'], tape: 'rgba(255, 60, 60, 0.9)',
  stand: '#5b6270', step: '#7a8291', roof: '#c8323c', rail: '#e8e8ea',
};

/** The pits' look: the team's overalls, the hangar, its banner, the tyres, the tool chests. */
export const PIT = {
  overalls: '#ff2e88', legs: '#2a2a33', cap: '#ffd23f', board: '#ffd23f',
  wall: '#d9dce2', wallDark: '#9aa0aa', roof: '#5b6270', floor: '#8d929b', apron: '#a9adb4', line: '#ffd23f',
  banner: '#ff2e88', bannerText: '#ffffff', tyre: '#1c1c22', chest: '#c8323c', chestTop: '#e04a52',
  marshal: '#ff8a1e', marshalLegs: '#2a2f45', platform: '#7a8291', flagDark: '#15151a', flagLight: '#f4f4f0',
};

/** A bend tighter than this (m of radius) gets a crowd on its outside. */
const CROWD_RADIUS = 45;

/** The scene's own seeded random (mulberry32). */
export function seeded(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The size of a grid cell, m. */
export const CELL = 40;
const key = (x, y) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`;

/** How far a point is from the road's edge, m (negative on the road), from a grid of the centreline's points. */
function edgeDistance(track) {
  const grid = new Map();
  for (const p of [track.pts, ...(track.branches || []).map(b => b.pts)].flat()) {
    const k = key(p.x, p.y);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(p);
  }
  return (x, y) => {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    let best = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const p of grid.get(`${cx + i},${cy + j}`) || []) {
        // A narrow stretch narrows the road, not the clearing: the trees stand where a full road's would
        const d = Math.hypot(p.x - x, p.y - y) - Math.max(p.w, 7) / 2;
        if (d < best) best = d;
      }
    }
    return best;
  };
}

/** The props' size range, m (radius). */
const SIZE = { tree: [2.2, 4.2], dead: [1.6, 3], bush: [0.9, 1.8], rock: [0.6, 1.4], hay: [0.9, 1.1], stump: [0.5, 0.8] };

/**
 * Where the people stand on `track`: `{ stands, crowd, clear, pit, marshal }`. `stands` are the
 * grandstands (`{ x, y, h, side, len, dep, v }`, a rectangle along the road, on the road's left (side 1)
 * or right), `crowd` the fans and the bales in front of them, as props; `clear` the circles no tree may
 * grow in; on a circuit, `pit` the pits' hangar past the line (`{ x, y, h, side, len, dep, s, crew, stop }`,
 * null if no room) and `marshal` the flag marshal by the line (`{ x, y, h, side }`). From its own seed,
 * so the trees stay put.
 */
export function people(track, edge = edgeDistance(track)) {
  const rnd = seeded(`${track.id}:crowd`);
  const P = track.pts, stands = [], crowd = [], clear = [];
  const at = (p, side, d, along = 0) => ({ x: p.x - Math.sin(p.h) * side * d + Math.cos(p.h) * along, y: p.y + Math.cos(p.h) * side * d + Math.sin(p.h) * along });
  // The grandstands: by the start line and by the finish, on the side with room for them
  const LEN = 22, DEP = 7;
  const near = s0 => { const s = track.loop ? ((s0 % track.length) + track.length) % track.length : s0; return P.reduce((a, q) => (Math.abs(q.s - s) < Math.abs(a.s - s) ? q : a), P[0]); };
  const box = (c, h, len, dep) => [c, ...[-1, 1].flatMap(a => [-1, 1].map(b => ({ x: c.x + Math.cos(h) * a * len / 2 - Math.sin(h) * b * dep / 2, y: c.y + Math.sin(h) * a * len / 2 + Math.cos(h) * b * dep / 2 })))];
  const free = (c, r) => stands.every(st => Math.hypot(st.x - c.x, st.y - c.y) > r + st.len / 2 + 2);
  const stand = (p, side) => {
    const c = at(p, side, p.w / 2 + 6 + DEP / 2);
    if (!box(c, p.h, LEN, DEP).every(q => edge(q.x, q.y) > 4) || !free(c, LEN / 2)) return false;
    stands.push({ x: c.x, y: c.y, h: p.h, side, len: LEN, dep: DEP, v: stands.length });
    clear.push({ x: c.x, y: c.y, r: LEN / 2 + 4 });
    return true;
  };
  // A point-to-point stage: one by the start and one by the finish
  if (!track.loop) for (const s0 of [24, track.gates[track.gates.length - 1].s - 4]) { const p = near(s0); stand(p, 1) || stand(p, -1); }
  // A circuit (the finish is the start line): grandstands round the line, before it and after it, on
  // both sides where there is room (the owner, 2026-11-28: «más bandejas de galería … alrededor de la
  // línea de meta, tanto antes como después de ella»), and one halfway round
  else {
    for (const s0 of [-54, -27, 24, 51]) for (const side of [1, -1]) stand(near(s0), side);
    const p = near(track.length / 2); stand(p, 1) || stand(p, -1);
  }
  // A circuit's pits (the owner, 2026-11-28: «que el auto pare junto a un grupo de gente técnica, como
  // un hangar de pits al lado de la pista»): a hangar past the line, on the side with room, its open
  // front toward the road behind an apron where the crew waits; the car stops on the road beside it
  // (finale.js). And by the line, a marshal on a stand who waves the chequered flag.
  let pit = null, marshal = null;
  if (track.loop) {
    const HL = 18, HD = 10, APRON = 5;
    for (const s0 of [125, 150, 100, 180]) {
      const p = near(s0);
      for (const side of [-1, 1]) {
        const c = at(p, side, p.w / 2 + APRON + HD / 2);
        if (pit || !box(c, p.h, HL, HD).every(q => edge(q.x, q.y) > APRON - 0.5) || !free(c, HL / 2)) continue;
        const crew = [-4.5, -2.2, 0.4, 2.6, 4.8].map((a, n) => ({ ...at(p, side, p.w / 2 + 2 + (n % 2) * 1.1, a), v: n }));
        const stop = at(p, side, p.w / 2 - 1.5);
        pit = { x: c.x, y: c.y, h: p.h, side, len: HL, dep: HD, apron: APRON, s: p.s, w: p.w, crew, stop: { ...stop, h: p.h } };
        clear.push({ x: c.x, y: c.y, r: HL / 2 + 3 });
      }
      if (pit) break;
    }
    // On the approach, where the driver sees him coming
    const p = near(-14);
    for (const side of [1, -1]) {
      const q = at(p, side, p.w / 2 + 2.6);
      if (marshal || edge(q.x, q.y) < 1.5 || !free(q, 1)) continue;
      // Facing the cars as they come, half toward the road: the flag reads from the driver's seat
      marshal = { x: q.x, y: q.y, h: p.h - side * Math.PI * 0.75, side };
      clear.push({ x: q.x, y: q.y, r: 2 });
    }
  }
  // No crowd crowding the pits: the crew has them to itself
  const byPit = q => pit && Math.hypot(q.x - pit.x, q.y - pit.y) < pit.len / 2 + 12;
  // The crowds: at the middle of every tight bend, on its outside, where a car that goes wide would go
  for (let i = 0; i < P.length; i++) {
    if (Math.abs(P[i].k) < 1 / CROWD_RADIUS) continue;
    let j = i;
    while (j + 1 < P.length && Math.sign(P[j + 1].k) === Math.sign(P[i].k) && Math.abs(P[j + 1].k) >= 1 / CROWD_RADIUS) j++;
    const p = P[(i + j) >> 1], side = -Math.sign(p.k);
    i = j;
    if (p.s < 60) continue;
    // A row of bales, then the people behind them
    for (let a = -7; a <= 7; a += 1.6) {
      const q = at(p, side, p.w / 2 + 4.6, a);
      if (edge(q.x, q.y) > 3.2 && !byPit(q)) crowd.push({ kind: 'bale', x: q.x, y: q.y, r: 0.6, v: Math.floor(rnd() * 2) });
    }
    const n = 16 + Math.floor(rnd() * 9);
    for (let f = 0; f < n; f++) {
      const q = at(p, side, p.w / 2 + 6.5 + rnd() * 3.5, (rnd() - 0.5) * 15);
      if (edge(q.x, q.y) > 4.5 && !byPit(q)) crowd.push({ kind: 'fan', x: q.x, y: q.y, r: 0.5, v: Math.floor(rnd() * 32), ph: rnd() * Math.PI * 2 });
    }
    const c = at(p, side, p.w / 2 + 8);
    clear.push({ x: c.x, y: c.y, r: 12 });
  }
  return { stands, crowd, clear, pit, marshal };
}

/**
 * The scenery of `track` in `setting`: `{ patches, cells }`, the ground's patches and the props by
 * grid cell, each `{ kind, x, y, r, v }` (`v` picks a colour variant).
 */
export function scenery(track, setting) {
  const S = SETTINGS[setting] || SETTINGS.meadow;
  const rnd = seeded(`${track.id}:${setting}`);
  const edge = edgeDistance(track);
  const kinds = Object.entries(S.props);
  const pick = () => { let u = rnd(); for (const [k, p] of kinds) { if ((u -= p) <= 0) return k; } return kinds[0][0]; };
  const cells = new Map(), patches = new Map();
  const put = (map, item) => { const k = key(item.x, item.y); if (!map.has(k)) map.set(k, []); map.get(k).push(item); };
  const { stands, crowd, clear, pit, marshal } = people(track, edge);
  for (const it of crowd) put(cells, it);
  const free = (x, y, r) => clear.every(c => Math.hypot(c.x - x, c.y - y) > c.r + r);
  // Along the main road and along each fork
  for (const P of [track.pts, ...(track.branches || []).map(b => b.pts)]) for (let i = 0; i < P.length; i += 2) {
    const p = P[i], nx = -Math.sin(p.h), ny = Math.cos(p.h);
    for (const side of [-1, 1]) {
      // Props: up to two every 4 m on each side, most of them near the road where the player sees them
      for (let tries = 0; tries < 2; tries++) {
        if (rnd() >= 0.8 * S.density) continue;
        const kind = pick();
        const r = SIZE[kind][0] + rnd() * (SIZE[kind][1] - SIZE[kind][0]);
        const d = p.w / 2 + 3 + r + Math.pow(rnd(), 2) * 50;
        const along = (rnd() - 0.5) * 4;
        const x = p.x + nx * side * d + Math.cos(p.h) * along, y = p.y + ny * side * d + Math.sin(p.h) * along;
        // Off the road and its shoulder everywhere, also where another bend passes near
        if (edge(x, y) > r + 2.5 && free(x, y, r)) put(cells, { kind, x, y, r, v: Math.floor(rnd() * 3) });
      }
      // The ground's patches: under everything, the road paints over them
      if (rnd() < 0.5) {
        const d = p.w / 2 + rnd() * 60;
        put(patches, { x: p.x + nx * side * d, y: p.y + ny * side * d, r: 2 + rnd() * 4, v: Math.floor(rnd() * 3) });
      }
    }
  }
  return { patches, cells, stands, pit, marshal };
}

/** The items of `map` in the cells within `reach` of (cx, cy), into `out`. */
export function near(map, cx, cy, reach, out = []) {
  out.length = 0;
  const x0 = Math.floor((cx - reach) / CELL), x1 = Math.floor((cx + reach) / CELL);
  const y0 = Math.floor((cy - reach) / CELL), y1 = Math.floor((cy + reach) / CELL);
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) {
    const items = map.get(`${i},${j}`);
    if (items) for (const it of items) out.push(it);
  }
  return out;
}

/** The setting a stage is drawn in: the lab panel's pick, or the stage's own. */
export const settingOf = (track, pick) => (SETTINGS[pick] ? pick : SETTINGS[track.setting] ? track.setting : 'meadow');

/**
 * What the car can hit, as circles for the engine (`track.solids`): a tree's trunk (its crown is
 * above the car, so only the trunk stops it), a dead tree's trunk, a stump, a rock, a hay bale.
 * Bushes are soft: the car drives through them.
 */
const SOLID = { tree: r => 0.25 * r, dead: r => 0.22 * r, stump: r => r, rock: r => 0.85 * r, hay: r => 0.9 * r, bale: r => r };
export function solids({ cells, stands = [], pit = null }) {
  const out = [];
  // The pits' hangar: like a grandstand, a row of circles along its length
  if (pit) for (let a = -pit.len / 2 + pit.dep / 2; a <= pit.len / 2 - pit.dep / 2 + 0.01; a += pit.dep / 3) {
    out.push({ x: Math.round((pit.x + Math.cos(pit.h) * a) * 100) / 100, y: Math.round((pit.y + Math.sin(pit.h) * a) * 100) / 100, r: pit.dep / 2 });
  }
  // A grandstand: circles along its length, as deep as it is
  for (const st of stands) for (let a = -st.len / 2 + st.dep / 2; a <= st.len / 2 - st.dep / 2 + 0.01; a += st.dep / 3) {
    out.push({ x: Math.round((st.x + Math.cos(st.h) * a) * 100) / 100, y: Math.round((st.y + Math.sin(st.h) * a) * 100) / 100, r: st.dep / 2 });
  }
  for (const it of [...cells.values()].flat()) {
    const f = SOLID[it.kind];
    if (f) out.push({ x: it.x, y: it.y, r: Math.round(f(it.r) * 100) / 100 });
  }
  return out;
}
