/**
 * Drift: the 3D scene, seen from behind the car (docs/rally/path-2-3d.md). The same interface as the
 * top-down scene.js, so the game picks one or the other and nothing else changes:
 *
 *   escena3d(canvas) → { draw(g, alpha, view), resize(), dispose() } | null (no WebGL: use scene.js)
 *
 * It reads the engine's state and never writes it. The world is built once per stage and setting from
 * the same data the top-down scene draws (the road and its forks, scenery.js's props, crowds and
 * grandstands, the ramps and pads), so both views show the same stage: the same tree is where the car
 * hits it. Flat-shaded low poly with no textures (gl3d.js): a colour per face, one sun, fog to the
 * horizon, baked shadows. The ground rises into hills only far from the road, where nothing is solid.
 *
 * The world is cut into square chunks, each one buffer, and only the chunks near the camera are drawn.
 * What moves is drawn every frame: the car (wheels that steer, brake lights, a body that leans and
 * darkens with each crash), the gates (the next one yellow), tyre tracks, dust, sparks and smoke.
 *
 * The camera is calm on purpose (the owner is sensitive to camera movement): behind and above the car,
 * following its direction of travel (not its heading, so a slide shows the car's side), eased over
 * about half a second, never rolling, never shaking; its field of view opens a little with speed, eased
 * over almost a second. With reduced motion it is eased twice as much and opens half as far.
 */
import { SETTINGS, DRIFT_COLOURS, scenery, settingOf, seeded } from './scenery.js';
import { renderer, Mesh, mat4, rgb } from './gl3d.js';
import { carMeshes } from './car3d.js';
import { current as livery, key as liveryKey } from './livery.js';
import { addProp, addStand, addPit, personMesh, crewMesh, marshalMesh } from './props3d.js';
import { cheer } from './cheer.js';
import { ghostLabel } from './ghost-label.js';
import { animalAt } from './animals.js';
import { dirtMarks } from './junctions.js';
import { SWING, SWING_M, left } from './finale.js';
import { paceNotes } from './notes.js';

/** Per setting: the sky (top, horizon = fog), the sun's direction (x, y, z, unit-ish), the fog's start and end, m. */
const SKY = {
  meadow: { top: '#4f93dc', low: '#cfe3ef', sun: [0.45, -0.4, 0.8], fog: [90, 320] },
  forest: { top: '#3b2448', low: '#e59a68', sun: [0.85, -0.2, 0.35], fog: [70, 280] },
  plain: { top: '#1f2650', low: '#8d8fb4', sun: [-0.6, -0.4, 0.5], fog: [80, 300] },
};
/** The colours that are the same everywhere. */
const COLOURS = {
  asphalt: '#4a4a50', line: '#f2f2ee', centre: '#ffd65a', gate: '#ffffff', gateNext: '#ffd23f', post: '#1b1b22',
  chequerDark: '#15151a', chequerLight: '#f4f4f0',
  car: '#ff2e88', carRoof: '#d81f70', stripe: '#ffffff', glass: '#2e2a40', wheel: '#14141a', rim: '#9a9aa4',
  headlight: '#fff6c8', brakeOn: '#ff3b30', brakeOff: '#5a1020', reverse: '#ffffff',
  ramp: '#8a5a2b', rampEdge: '#c58a4a', boost: '#6ee7ff',
  spark: '#ffd23f', mark: '#000000', chevron: '#e8232f', chevronMark: '#ffffff',
};
const CAR_L = 4.2, CAR_W = 1.8;
/**
 * The camera: metres behind and above the car, how far ahead it looks, its field of view and how fast it
 * eases. Higher and further back since the redesign (A1, read the road: at 8.5 m behind and 3.8 up the
 * car hid a third of the screen and the bend ahead): the car is smaller and the road shows further on.
 * The field of view opens with speed (`fovFast` at the top speed), eased, so speed reads as speed.
 */
const CAM = { back: 11, up: 5.2, look: 24, fov: 58 * Math.PI / 180, fovFast: 70 * Math.PI / 180, fovSpeed: 60, ease: 0.22 };
/** The world's chunks, m a side, and how far around the camera they are drawn. */
const CHUNK = 120;
/** The flag marshal's swing, drawn in this many steps, and how long one swing takes, ms. */
const FLAG_STEPS = 12, FLAG_MS = 900;
const TRACKS = 500, MARK_SLIP = 1.4, DUST = 90, BITS = 96, SMOKE = 40;
const MAX_DPR = 2;
const quiet = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const shade = (col, k) => col.map((v, i) => (i < 3 ? Math.min(1, v * k) : v));

/* ---------------- The world, built once per stage and setting ---------------- */

/** The look of a stretch of road: the setting's own, or the other surface's usual one (as scene.js). */
function roadLook(S, sf) {
  const native = S.lines ? 'asphalt' : 'gravel';
  const L = sf === native ? S : SETTINGS[sf === 'asphalt' ? 'plain' : 'meadow'];
  return { road: L.road, ruts: !!L.ruts, lines: !!L.lines };
}

/** A gentle, seeded ground height far from the road: low hills. */
function hills(seedText) {
  const rnd = seeded(seedText), waves = Array.from({ length: 5 }, () => ({ a: rnd() * Math.PI * 2, k: 0.006 + rnd() * 0.02, p: rnd() * 6, amp: 2 + rnd() * 6 }));
  return (x, y) => waves.reduce((h, w) => h + w.amp * (1 + Math.sin((Math.cos(w.a) * x + Math.sin(w.a) * y) * w.k + w.p)) / 2, 0);
}

function buildWorld(track, settingName) {
  const S = SETTINGS[settingName];
  const sky = SKY[settingName];
  const sunXY = S.sun;   // the top-down shadow's offset: the same direction here
  const chunks = new Map();
  const at = (x, y) => {
    const k = `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
    if (!chunks.has(k)) chunks.set(k, { mesh: new Mesh(), x: (Math.floor(x / CHUNK) + 0.5) * CHUNK, y: (Math.floor(y / CHUNK) + 0.5) * CHUNK });
    return chunks.get(k).mesh;
  };
  const wetK = 1;   // (rain left with the redesign; kept as the shade every colour goes through)
  const roads = [track.pts, ...(track.branches || []).map(b => b.pts)];

  // The ground: a grid of 16 m cells over the stage and well beyond it, each face its own shade
  const all = roads.flat();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of all) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const M = sky.fog[1] + 60, G = 16;
  x0 = Math.floor((x0 - M) / G) * G; y0 = Math.floor((y0 - M) / G) * G; x1 = Math.ceil((x1 + M) / G) * G; y1 = Math.ceil((y1 + M) / G) * G;
  // Distance to the road, coarse: the centreline every 8 m, in a 40 m grid searched outward
  const coarse = new Map();
  all.forEach((p, i) => { if (i % 4) return; const k = `${Math.floor(p.x / 40)},${Math.floor(p.y / 40)}`; if (!coarse.has(k)) coarse.set(k, []); coarse.get(k).push(p); });
  let nearP = null;
  const dist = (x, y) => {
    const cx = Math.floor(x / 40), cy = Math.floor(y / 40);
    let best = Infinity; nearP = null;
    for (let r = 0; r <= 5; r++) {
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        for (const p of coarse.get(`${cx + i},${cy + j}`) || []) { const d = Math.hypot(p.x - x, p.y - y); if (d < best) { best = d; nearP = p; } }
      }
      if (best < (r) * 40) break;
    }
    return best;
  };
  // The height of the ground at (x, y) near the roads: the nearest road point's (relief.js)
  const fine = new Map();
  for (const p of all) { const k = `${Math.floor(p.x / 10)},${Math.floor(p.y / 10)}`; if (!fine.has(k)) fine.set(k, []); fine.get(k).push(p); }
  const elev = (x, y) => {
    const cx = Math.floor(x / 10), cy = Math.floor(y / 10);
    let best = Infinity, e = null;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of fine.get(`${cx + i},${cy + j}`) || []) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < best) { best = d; e = p.e || 0; } }
    if (e === null) { dist(x, y); e = nearP?.e || 0; }
    return e;
  };
  const hill = hills(`${track.id}:hills`);
  const rnd = seeded(`${track.id}:${settingName}:ground`);
  const nx = (x1 - x0) / G, ny = (y1 - y0) / G;
  const H = [];
  for (let i = 0; i <= nx; i++) {
    H.push([]);
    // The road's own height near it (sunk a little under the road's skirt), the hills far from it
    for (let j = 0; j <= ny; j++) {
      const x = x0 + i * G, y = y0 + j * G, d = dist(x, y), far = smooth(70, 190, d), e = nearP?.e || 0;
      H[i].push(e * (1 - far) + hill(x, y) * far - 0.02 - 0.35 * (1 - smooth(10, 28, d)));
    }
  }
  // The ground's height at (x, y) exactly as its mesh has it: the same two triangles per cell
  const groundZ = (x, y) => {
    const fi = (x - x0) / G, fj = (y - y0) / G, i = Math.max(0, Math.min(nx - 1, Math.floor(fi))), j = Math.max(0, Math.min(ny - 1, Math.floor(fj)));
    const u = fi - i, v = fj - j;
    return u >= v ? H[i][j] + (H[i + 1][j] - H[i][j]) * u + (H[i + 1][j + 1] - H[i + 1][j]) * v
      : H[i][j] + (H[i + 1][j + 1] - H[i][j + 1]) * u + (H[i][j + 1] - H[i][j]) * v;
  };
  const ground = rgb(S.ground, wetK);
  const patchCols = S.patches.map(p => { const m = p.match(/[\d.]+/g).map(Number); return [m[0] / 255, m[1] / 255, m[2] / 255, m[3]]; });
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = x0 + i * G, y = y0 + j * G;
    const a = [x, y, H[i][j]], b = [x + G, y, H[i + 1][j]], c = [x + G, y + G, H[i + 1][j + 1]], d = [x, y + G, H[i][j + 1]];
    const mix = (pc, k) => [0, 1, 2].map(n => ground[n] * (1 - pc[3] * k) + pc[n] * pc[3] * k);
    const col1 = mix(patchCols[Math.floor(rnd() * patchCols.length)], 1.4 * rnd()), col2 = mix(patchCols[Math.floor(rnd() * patchCols.length)], 1.4 * rnd());
    const m = at(x + G / 2, y + G / 2);
    m.tri(a, b, c, col1).tri(a, c, d, col2);
  }

  // The roads: a shoulder, then the road over it, then its ruts or its lines; a colour per stretch
  const shoulder = rgb(S.shoulder, wetK);
  for (const P of roads) {
    for (let i = 0; i + 1 < P.length; i++) {
      const p = P[i], q = P[i + 1], m = at(p.x, p.y);
      const edge = (o, z, u) => { const r = u ? q : p; return [r.x - Math.sin(r.h) * o, r.y + Math.cos(r.h) * o, z + (r.e || 0)]; };
      const strip = (o0, o1, z, col) => m.quad(edge(o0, z, 0), edge(o0, z, 1), edge(o1, z, 1), edge(o1, z, 0), col);
      const L = roadLook(S, p.sf);
      strip(-(p.w / 2 + 1.6), p.w / 2 + 1.6, 0.02, shoulder);
      // A skirt of ground falling from the shoulder's edge: no gap between the road and the ground over the relief
      for (const sd of [-1, 1]) {
        const a = sd * (p.w / 2 + 1.6), b = sd * (p.w / 2 + 4.5);
        m.quad(edge(a, 0.02, 0), edge(a, 0.02, 1), edge(b, -0.7, 1), edge(b, -0.7, 0), ground);
      }
      strip(-p.w / 2, p.w / 2, 0.04, rgb(L.road, wetK * (i % 2 ? 1 : 0.985)));
      if (L.ruts) for (const o of [-1.25, 1.25]) strip(o - 0.35, o + 0.35, 0.05, rgb(L.road, wetK * 0.86));
      if (L.lines) {
        for (const o of [-p.w / 2 + 0.45, p.w / 2 - 0.45]) strip(o - 0.09, o + 0.09, 0.05, rgb(COLOURS.line));
        if (Math.floor(p.s / 4) % 2 === 0) strip(-0.1, 0.1, 0.05, rgb(COLOURS.centre));
      }
    }
  }

  // Where gravel meets asphalt, the dirt the cars carry onto it (junctions.js): flat patches a hair over
  // the paint, each the asphalt's colour turned toward the gravel's by its opacity
  const tar = rgb(roadLook(S, 'asphalt').road, wetK), grit = rgb(roadLook(S, 'gravel').road, wetK);
  for (const d of dirtMarks(track)) {
    const col = [0, 1, 2].map(n => tar[n] + (grit[n] - tar[n]) * Math.min(1, d.a * 1.15)), z = 0.055 + d.e;
    const c = Math.cos(d.h), sn = Math.sin(d.h), ring = [];
    for (let k = 0; k < 8; k++) {
      const u = Math.cos(k * Math.PI / 4) * d.rx, v = Math.sin(k * Math.PI / 4) * d.ry;
      ring.push([d.x + c * u - sn * v, d.y + sn * u + c * v, z]);
    }
    const m = at(d.x, d.y), mid = [d.x, d.y, z];
    for (let k = 0; k < 8; k++) m.tri(mid, ring[k], ring[(k + 1) % 8], col);
  }

  // Tufts of grass and pebbles along the roads' edges, where the camera passes close: the detail that
  // gives the ground its scale (the owner, 2026-11-27: «más definición … al entorno»)
  const tuftCols = (S.trees ? [S.trees[0][1], S.trees[1][2], S.bush[1]] : [S.bush[0], S.bush[1], S.rock[0]]).map(c => rgb(c, wetK));
  const pebbleCols = [rgb(S.rock[0], wetK), rgb(S.rock[1], wetK), rgb(S.shoulder, wetK * 0.8)];
  const rt = seeded(`${track.id}:${settingName}:tufts`);
  // How far (x, y) is from the edge of any road, m: none may land on another road where two pass close
  const offRoad = (x, y) => {
    const cx = Math.floor(x / 10), cy = Math.floor(y / 10);
    let best = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of fine.get(`${cx + i},${cy + j}`) || []) best = Math.min(best, Math.hypot(p.x - x, p.y - y) - p.w / 2);
    return best;
  };
  for (const P of roads) for (let i = 0; i < P.length; i += 2) {
    const p = P[i], nxp = -Math.sin(p.h), nyp = Math.cos(p.h);
    for (const side of [-1, 1]) {
      // Pebbles on the shoulder
      for (let k = 0; k < 2; k++) {
        const d = p.w / 2 + 0.3 + rt() * 1.4, a = (rt() - 0.5) * 4, r = 0.06 + rt() * 0.12;
        const x = p.x + nxp * side * d + Math.cos(p.h) * a, y = p.y + nyp * side * d + Math.sin(p.h) * a;
        const col = pebbleCols[Math.floor(rt() * 3)], tw = rt() * 6;
        if (offRoad(x, y) > 0.15) at(x, y).blob(x, y, 0.01 + (p.e || 0), r, r * 1.2, 5, col, tw);
      }
      // Tufts in the grass beyond it: three or four blades leaning out
      for (let k = 0; k < 3; k++) {
        const d = p.w / 2 + 1.9 + Math.pow(rt(), 1.5) * 9, a = (rt() - 0.5) * 4, hgt = 0.25 + rt() * 0.35;
        const x = p.x + nxp * side * d + Math.cos(p.h) * a, y = p.y + nyp * side * d + Math.sin(p.h) * a;
        const m = at(x, y), col = tuftCols[Math.floor(rt() * tuftCols.length)], blades = 3 + Math.floor(rt() * 2), turn = rt() * 6;
        // On the skirt falling from the shoulder, or on the ground beyond it, whichever is higher
        const keep = offRoad(x, y) > 1.8, skirt = (p.e || 0) + 0.02 - 0.72 * Math.min(1, Math.max(0, (d - p.w / 2 - 1.6) / 2.9));
        const ez = Math.max(groundZ(x, y), d < p.w / 2 + 4.5 ? skirt : -Infinity);
        for (let b = 0; b < blades; b++) {
          const ang = turn + b * Math.PI * 2 / blades, lean = 0.12 + rt() * 0.12, wb = 0.05;
          const tip = [x + Math.cos(ang) * lean, y + Math.sin(ang) * lean, ez + hgt * (0.7 + rt() * 0.3)];
          if (keep) m.tri([x - Math.sin(ang) * wb, y + Math.cos(ang) * wb, ez + 0.02], [x + Math.sin(ang) * wb, y - Math.cos(ang) * wb, ez + 0.02], tip, col);
        }
      }
    }
  }

  // The ramps (a wedge up to the crest)
  for (const r of track.ramps || []) {
    const m = at(r.x, r.y), c = Math.cos(r.h), s = Math.sin(r.h), e = elev(r.x, r.y);
    const P = (a, o, z) => [r.x + c * a - s * o, r.y + s * a + c * o, z + e];
    const top = 0.9, col = rgb(COLOURS.ramp), side = rgb(COLOURS.ramp, 0.7);
    m.quad(P(-r.len, -r.half, 0.05), P(0, -r.half, top), P(0, r.half, top), P(-r.len, r.half, 0.05), col);
    m.tri(P(-r.len, -r.half, 0.05), P(0, -r.half, 0.05), P(0, -r.half, top), side);
    m.tri(P(0, r.half, 0.05), P(-r.len, r.half, 0.05), P(0, r.half, top), side);
    m.quad(P(0, -r.half, 0.05), P(0, r.half, 0.05), P(0, r.half, top), P(0, -r.half, top), side);
    for (let a = -r.len + 0.6; a < -0.3; a += 1.1) {
      const z0 = 0.06 + top * (a + r.len) / r.len, z1 = 0.06 + top * (a + 0.35 + r.len) / r.len;
      m.quad(P(a, -r.half, z0), P(a + 0.35, -r.half, z1), P(a + 0.35, r.half, z1), P(a, r.half, z0), rgb(COLOURS.rampEdge));
    }
  }
  // Baked shadows: a dark disc on the ground, pushed away from the sun (the top-down offset, longer)
  const shadowCol = (() => { const m = S.shadow.match(/[\d.]+/g).map(Number); return [m[0] / 255, m[1] / 255, m[2] / 255, Math.min(0.5, m[3])]; })();
  const shadow = (m, x, y, r, len) => {
    const n = 8, cx = x + sunXY[0] * len, cy = y + sunXY[1] * len;
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
      m.tri([cx, cy, 0.03], [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, 0.03], [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, 0.03], shadowCol);
    }
  };

  // The props, the crowds and the grandstands
  const { cells, stands, pit, marshal } = scenery(track, settingName);
  // Fans face the nearest point of the road (a coarse search: they stand a few metres from it)
  const face = (x, y) => {
    let best = Infinity, p = track.pts[0];
    for (let i = 0; i < track.pts.length; i += 2) { const q = track.pts[i], d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < best) { best = d; p = q; } }
    return Math.atan2(p.y - y, p.x - x);
  };
  // The fans and the grandstands' tiers are listed, not baked: they jump and cheer (cheer.js)
  const fans = [], rows = [];
  const ctx = { S, wetK, shadow, face, trackId: track.id, z: 0, fans, rows, newMesh: () => new Mesh() };
  // Each on the ground where it stands (the relief): built from 0 and lifted (Mesh.lift; a fan and a
  // tier take the lift of the mesh they were added with)
  const lifted = (m, x, y, add) => { m.lift = groundZ(x, y); add(m); m.lift = 0; };
  for (const it of [...cells.values()].flat()) lifted(at(it.x, it.y), it.x, it.y, m => addProp(m, it, ctx));

  // Chevron boards on the outside of the tight bends (pace notes of grade 2 and 1, notes.js): red boards
  // with white arrows pointing the way the road goes, facing the car that comes, clear of every prop
  const solidsNear = [...cells.values()].flat().map(it => ({ x: it.x, y: it.y, r: it.r || 1 })).concat(stands.map(st => ({ x: st.x, y: st.y, r: 9 })));
  for (const b of chevronBoards(track)) {
    if (solidsNear.some(o => Math.hypot(o.x - b.x, o.y - b.y) < o.r + 1.4) || offRoad(b.x, b.y) < 1.2) continue;
    lifted(at(b.x, b.y), b.x, b.y, m => addChevron(m, b));
  }
  for (const st of stands) lifted(at(st.x, st.y), st.x, st.y, m => addStand(m, st, ctx));
  if (pit) lifted(at(pit.x, pit.y), pit.x, pit.y, m => addPit(m, pit));

  for (const m of chunks.values()) m.mesh.lift = 0;
  // What could stand between the finish's camera and the car: the trees and bushes, as circles
  const tall = [...cells.values()].flat().filter(it => it.kind === 'tree' || it.kind === 'dead' || it.kind === 'bush').map(it => ({ x: it.x, y: it.y, r: it.r }));
  return { track, setting: settingName, S, sky, chunks: [...chunks.values()], fans, rows, stands, pit, marshal, tall, bufs: null, elev };
}

/** Where a chevron board stands: the outside of each bend of grade 2 or 1, every 12 m or so along it. */
export const CHEVRON = { grade: 2, every: 12, out: 3.2 };
export function chevronBoards(track) {
  const P = track.pts, L = track.length, out = [];
  const pointAt = s => {
    s = track.loop ? ((s % L) + L) % L : Math.min(s, P.at(-1).s);
    let lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (P[mid].s <= s) lo = mid; else hi = mid; }
    return P[lo];
  };
  for (const n of paceNotes(track)) {
    if (n.grade > CHEVRON.grade) continue;
    const len = n.end - n.s, k = Math.max(2, Math.round(len / CHEVRON.every) + 1);
    for (let i = 0; i < k; i++) {
      const p = pointAt(n.s + len * (i + 0.5) / k), side = n.dir === 'L' ? -1 : 1;   // the outside: away from the turn
      const d = p.w / 2 + CHEVRON.out;
      out.push({ x: p.x - Math.sin(p.h) * d * side, y: p.y + Math.cos(p.h) * d * side, h: p.h, dir: n.dir });
    }
  }
  return out;
}

/** A chevron board facing the car coming along heading `h`, its arrows pointing `dir` (into `m`, from the ground at 0). */
function addChevron(m, b) {
  const c = Math.cos(b.h), s = Math.sin(b.h), red = rgb(COLOURS.chevron), white = rgb(COLOURS.chevronMark), post = rgb(COLOURS.post);
  // Along the board: the driver's left; toward the driver: back along the road
  const lx = -s, ly = c, P = (u, v, f = 0) => [b.x + lx * u - c * f, b.y + ly * u - s * f, v];
  for (const u of [-0.55, 0.55]) m.box(b.x + lx * u + c * 0.06, b.y + ly * u + s * 0.06, 0.55, 0.06, 0.06, 0.55, b.h, post);
  m.box(b.x, b.y, 1.35, 0.05, 0.85, 0.4, b.h, red);
  const d = b.dir === 'L' ? 1 : -1, top = 1.66, mid = 1.35, bot = 1.04, f = 0.06;
  for (const cu of [-0.38, 0.38]) {
    const p1 = P(cu - d * 0.25, top, f), p2 = P(cu - d * 0.02, top, f), p3 = P(cu + d * 0.27, mid, f);
    const p4 = P(cu - d * 0.02, bot, f), p5 = P(cu - d * 0.25, bot, f), p6 = P(cu + d * 0.04, mid, f);
    m.quad(p1, p2, p3, p6, white).quad(p6, p3, p4, p5, white);
  }
}

/** One gate: two posts and a banner across the road (the finish's is chequered), into `m`. */
function gateMesh(gt, finish, e = 0, m = new Mesh()) {
  const c = Math.cos(gt.h), s = Math.sin(gt.h);
  const P = (a, o, z) => [gt.x + c * a - s * o, gt.y + s * a + c * o, z + e];
  for (const o of [-gt.half - 0.3, gt.half + 0.3]) m.box(gt.x - s * o, gt.y + c * o, 1.95 + e, 0.14, 0.14, 1.95, gt.h, rgb(COLOURS.post));
  const o0 = -gt.half - 0.3, o1 = gt.half + 0.3, z0 = 3.4, z1 = 3.9;
  if (finish) {
    const n = 14;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const a0 = o0 + (o1 - o0) * i / n, a1 = o0 + (o1 - o0) * (i + 1) / n, zz0 = z0 + (z1 - z0) * j / 2, zz1 = z0 + (z1 - z0) * (j + 1) / 2;
      const col = rgb((i + j) % 2 ? COLOURS.chequerDark : COLOURS.chequerLight);
      m.quad(P(0, a0, zz0), P(0, a1, zz0), P(0, a1, zz1), P(0, a0, zz1), col);
      m.quad(P(0.02, a1, zz0), P(0.02, a0, zz0), P(0.02, a0, zz1), P(0.02, a1, zz1), col);
    }
  } else {
    const ban = rgb(COLOURS.gate);
    m.quad(P(0, o0, z0), P(0, o1, z0), P(0, o1, z1), P(0, o0, z1), ban);
    m.quad(P(0.02, o1, z0), P(0.02, o0, z0), P(0.02, o0, z1), P(0.02, o1, z1), ban);
  }
  return m;
}

/**
 * An animal that crosses the road (animals.js), facing +x, standing on z 0, in two steps of its walk
 * (`step` 0 or 1: which pair of legs is forward). A sheep: a woolly body, a dark face and legs; a deer:
 * tall legs, a brown body with a pale rump, a neck, a head with small antlers; a fox: short legs, an
 * orange body, a pointed head, a long brush with a white tip.
 */
function animalMesh(kind, step) {
  const m = new Mesh(), C = c => rgb(c), lean = step ? 1 : -1;
  const legs = (xs, half, len, w, col) => { for (const [lx, k] of xs) for (const sd of [-1, 1]) m.box(lx + lean * k * sd * len * 0.18, sd * half, len / 2, w, w, len / 2, 0, [C(col), C(col)]); };
  if (kind === 'sheep') {
    legs([[0.3, 1], [-0.3, -1]], 0.18, 0.32, 0.045, '#2b2620');
    m.blob(0, 0, 0.3, 0.46, 0.5, 9, C('#f1ede2')); m.blob(0.18, 0, 0.36, 0.34, 0.42, 8, C('#e8e2d4'), 0.3); m.blob(-0.2, 0, 0.34, 0.36, 0.4, 8, C('#ece7da'), 0.6);
    m.box(0.52, 0, 0.62, 0.13, 0.1, 0.11, 0, [C('#2b2620'), C('#2b2620')]);
    for (const sd of [-1, 1]) m.box(0.5, sd * 0.14, 0.7, 0.04, 0.07, 0.025, 0, [C('#2b2620'), C('#2b2620')]);
  } else if (kind === 'deer') {
    legs([[0.42, 1], [-0.42, -1]], 0.14, 0.78, 0.04, '#5a3a22');
    m.box(0, 0, 0.98, 0.62, 0.2, 0.2, 0, [C('#a46b3a'), C('#9a6436')]);
    m.box(-0.6, 0, 1.0, 0.06, 0.15, 0.15, 0, [C('#efe3cf'), C('#efe3cf')]);
    m.box(0.62, 0, 1.25, 0.1, 0.09, 0.26, 0, [C('#9a6436'), C('#9a6436')]);
    m.box(0.76, 0, 1.48, 0.17, 0.08, 0.08, 0, [C('#7d4f2a'), C('#7d4f2a')]);
    for (const sd of [-1, 1]) { m.box(0.68, sd * 0.1, 1.66, 0.015, 0.015, 0.12, 0, [C('#d9c7a6'), C('#d9c7a6')]); m.box(0.72, sd * 0.16, 1.76, 0.06, 0.015, 0.015, 0, [C('#d9c7a6'), C('#d9c7a6')]); }
  } else {
    legs([[0.22, 1], [-0.22, -1]], 0.08, 0.2, 0.03, '#3a2418');
    m.box(0, 0, 0.32, 0.32, 0.1, 0.11, 0, [C('#e0732f'), C('#d9682a')]);
    m.box(0.4, 0, 0.36, 0.1, 0.08, 0.08, 0, [C('#e0732f'), C('#e0732f')]);
    m.box(0.54, 0, 0.33, 0.06, 0.04, 0.04, 0, [C('#f4efe6'), C('#f4efe6')]);
    for (const sd of [-1, 1]) m.box(0.38, sd * 0.05, 0.47, 0.025, 0.02, 0.05, 0, [C('#3a2418'), C('#3a2418')]);
    m.box(-0.52, 0, 0.3, 0.22, 0.08, 0.07, 0, [C('#d9682a'), C('#d9682a')]);
    m.box(-0.78, 0, 0.29, 0.06, 0.06, 0.05, 0, [C('#f4efe6'), C('#f4efe6')]);
  }
  return m;
}

/* ---------------- The scene ---------------- */
export function escena3d(canvas) {
  let world = null, carBufs = null, carKey = '', gateBufs = null, dyn = null, fanBufs = null, animalBufs = null, crewBufs = null, flagBufs = null;
  const crowd = cheer();
  const R = renderer(canvas, {
    lost: () => { world = null; carBufs = null; gateBufs = null; dyn = null; fanBufs = null; animalBufs = null; crewBufs = null; flagBufs = null; },
    restored: () => {},
  });
  if (!R) return null;
  let W = 0, H = 0, dpr = 1, lastNow = 0;
  const label = ghostLabel(canvas);
  const cam = { a: Math.PI / 2, ready: false, x: 0, y: 0, z: 0, fov: CAM.fov };
  const pose = { roll: 0, pitch: 0, lastVf: 0, lastVs: 0, spin: 0, grade: 0 };
  const vp = mat4.create(), proj = mat4.create(), view = mat4.create(), M = mat4.create(), MW = mat4.create(), MF = mat4.create();
  // Tyre tracks: a ring of segments [x1, y1, x2, y2]; dust, sparks and smoke: fixed pools
  const marks = new Float32Array(TRACKS * 4), markZ = new Float32Array(TRACKS);
  let head = 0, count = 0, prevRear = null, lastG = null, lastCar = null, seenHits = 0, owed = 0, smokeOwed = 0;
  const puffs = Array.from({ length: DUST }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 1, r: 1, col: null }));
  const bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 1, r: 0.15, col: null }));
  const smoke = Array.from({ length: SMOKE }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 1, life: 1, r: 1, col: null }));
  let nextPuff = 0, nextBit = 0, nextSmoke = 0, sparkOwed = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(MAX_DPR, globalThis.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  resize();

  function settle(track, pick) {
    const setting = settingOf(track, pick);
    if (world && world.track === track && world.setting === setting) return world;
    if (world) { world.chunks.forEach(c => R.free(c.buf)); world.rows.forEach(r => { R.free(r.calm); R.free(r.up); }); }
    world = buildWorld(track, setting);
    for (const c of world.chunks) { c.buf = R.buffer(c.mesh); c.mesh = null; }
    for (const r of world.rows) { r.calm = R.buffer(r.calm); r.up = R.buffer(r.up); }
    crowd.setup(world.fans, world.stands);
    // Every fan variant, calm and cheering: 32 × 2 small meshes drawn where each fan stands
    // The pit crew (calm, cheering) and the flag marshal (at rest, then 12 steps of a swing)
    if (!crewBufs) crewBufs = Array.from({ length: 5 }, (_, v) => [R.buffer(crewMesh(new Mesh(), v, false)), R.buffer(crewMesh(new Mesh(), v, true))]);
    if (!flagBufs) flagBufs = [R.buffer(marshalMesh(new Mesh(), null)), ...Array.from({ length: FLAG_STEPS }, (_, i) => R.buffer(marshalMesh(new Mesh(), i / FLAG_STEPS)))];
    if (!fanBufs) fanBufs = Array.from({ length: 32 }, (_, v) => [R.buffer(personMesh(new Mesh(), v, false)), R.buffer(personMesh(new Mesh(), v, true))]);
    gateBufs?.forEach(b => R.free(b));
    // A gate inside a fork stands across the branch too: both in one buffer
    gateBufs = track.gates.map((gt, i) => {
      const finish = i === track.gates.length - 1, m = gateMesh(gt, finish, track.pts[gt.i]?.e || 0);
      if (gt.alt) gateMesh(gt.alt, finish, track.branches[gt.alt.fork].pts[gt.alt.j]?.e || 0, m);
      return R.buffer(m);
    });
    carParts();
    if (!dyn) dyn = { marks: R.buffer(null, true), parts: R.buffer(null, true), confetti: R.buffer(null, true) };
    return world;
  }

  /**
   * Where the finish's camera ends, as an angle round the car's stop in the pits: across the road and
   * ahead of it, the first of a few angles whose view of the stop no tree or bush stands in.
   */
  function finishView(pit) {
    const { x, y } = pit.stop, R = 10.5;
    let best = null, most = -Infinity;
    for (const t of [1.15, 0.9, 1.4, 0.65, 1.7, 2]) {
      const a = pit.h - pit.side * t, ex = x + Math.cos(a) * R, ey = y + Math.sin(a) * R;
      // The nearest a tree's crown comes to the line from the camera to the car
      let clear = Infinity;
      for (const it of world.tall) {
        if (Math.abs(it.x - x) > R + 6 || Math.abs(it.y - y) > R + 6) continue;
        const dx = x - ex, dy = y - ey, u = Math.max(0, Math.min(1, ((it.x - ex) * dx + (it.y - ey) * dy) / (dx * dx + dy * dy)));
        clear = Math.min(clear, Math.hypot(ex + dx * u - it.x, ey + dy * u - it.y) - it.r);
      }
      if (clear > 0.8) return a;
      if (clear > most) { most = clear; best = a; }
    }
    return best;
  }

  /** The car's buffers, made again when the player picks another colour or number (livery.js). */
  function carParts() {
    const lv = livery();
    if (carBufs && carKey === liveryKey(lv)) return;
    if (carBufs) Object.values(carBufs).forEach(b => R.free(b));
    carKey = liveryKey(lv);
    carBufs = Object.fromEntries(Object.entries(carMeshes(lv)).map(([k, m]) => [k, R.buffer(m)]));
  }

  function draw(g, alpha = 0, viewOpts = {}, ghost = null) {
    if (!W || !H || R.lost) return;
    const now = globalThis.performance?.now() ?? 0;
    const dt = Math.min(0.1, lastNow ? (now - lastNow) / 1000 : 0);
    lastNow = now;
    const car = g.car, { S, sky } = settle(g.track, viewOpts.setting);
    carParts();
    if (g !== lastG) {
      lastG = g; head = 0; count = 0; prevRear = null; lastCar = null; cam.ready = false;
      seenHits = car.hits?.length || 0;
      for (const p of [...puffs, ...bits, ...smoke]) p.age = p.life;
      crowd.reset();
    }
    const x = car.px + (car.x - car.px) * alpha, y = car.py + (car.y - car.py) * alpha;
    const h = car.ph + wrap(car.h - car.ph) * alpha;
    const c = Math.cos(h), s = Math.sin(h);
    const z = Math.max(0, car.z || 0);
    crowd.update({ x, y, vx: car.vx, vy: car.vy }, dt, quiet());
    // The ground under the car (relief.js), and its slope along the car's nose
    const ge = car.e || 0, rp = g.track.pts[g.idx] || g.track.pts[0];
    const slopeA = z > 0 ? 0 : Math.atan((rp.g || 0) * Math.cos(h - rp.h));
    if (dt > 0) pose.grade += (slopeA - pose.grade) * (1 - Math.exp(-dt / 0.08)); else pose.grade = slopeA;

    // The body leans: it rolls out of a turn and pitches under braking, a few degrees, eased
    const vf = car.vx * c + car.vy * s, vs = -car.vx * s + car.vy * c;
    if (dt > 0) {
      const af = (vf - pose.lastVf) / dt, yawRate = car.speed > 1 ? (vf * (car.steer || 0)) : 0;
      const k = 1 - Math.exp(-dt / 0.18);
      // Turning right (steer +1) the body rolls onto its left side: a negative roll
      pose.roll += (Math.max(-0.07, Math.min(0.07, -yawRate * 0.0018)) - pose.roll) * k;
      pose.pitch += (Math.max(-0.05, Math.min(0.05, -af * 0.004)) - pose.pitch) * k;
    }
    pose.lastVf = vf; pose.lastVs = vs;
    // The wheels turn as the car runs, and spin faster than it moves when it pulls away hard
    if (dt > 0) {
      const pull = (car.throttle || 0) * Math.max(0, 1 - car.speed / 15) * 22;
      pose.spin = (pose.spin + (vf / 0.36 + pull) * dt) % (Math.PI * 2);
    }

    // The camera: the direction of travel, eased; behind and above, looking ahead of the car. In reverse
    // it holds still (the owner, 2026-11-27): it neither swings round to the travel nor turns with the car
    const travel = car.speed > 2 ? Math.atan2(car.vy, car.vx) : h;
    const k = cam.ready ? 1 - Math.exp(-dt / (CAM.ease * (quiet() ? 2 : 1))) : 1;
    const reversing = vf < -0.3;
    if (!cam.ready) cam.a = h;
    else if (!reversing) cam.a = wrap(cam.a + wrap(travel - cam.a) * k);
    // Up and down with the road (half a jump's height), never under the ground behind the car
    const tz = ge + z * 0.5;
    cam.z = cam.ready ? cam.z + (tz - cam.z) * Math.min(1, k * 2) : tz;
    // The field of view opens with speed (half as much with reduced motion), eased over about a second
    const fovWant = CAM.fov + (CAM.fovFast - CAM.fov) * Math.min(1, Math.max(0, vf) / CAM.fovSpeed) * (quiet() ? 0.5 : 1);
    cam.fov = cam.ready ? cam.fov + (fovWant - cam.fov) * (1 - Math.exp(-dt / 0.8)) : fovWant;
    cam.ready = true;
    let eye, target;
    const pit = world.pit;
    if (g.mode === 'done' && pit) {
      // After the finish (finale.js): the camera swings round the car, slowly, from behind it to across
      // the road, ahead of it, lower, looking at the car with the pits' crew behind it
      // It turns as the car comes in to the pits (the last SWING_M m), never faster than over SWING s
      cam.fin ||= { u: 0, a1: finishView(pit) };
      const want = smooth(0, 1, 1 - left(g, pit) / SWING_M);
      cam.fin.u = Math.min(want, cam.fin.u + dt / SWING);
      const u = smooth(0, 1, cam.fin.u);
      const a0 = cam.a + Math.PI, a1 = cam.fin.a1;
      const a = a0 + wrap(a1 - a0) * u, r = CAM.back + (10.5 - CAM.back) * u, up = CAM.up + (3 - CAM.up) * u;
      const ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
      eye = [ex, ey, Math.max(up + cam.z, world.elev(ex, ey) + 1.4)];
      // From ahead of the car to the car itself, a little toward the pits
      const nx = -Math.sin(pit.h) * pit.side, ny = Math.cos(pit.h) * pit.side;
      const lookAt = CAM.look * (1 - u);
      target = [x + Math.cos(cam.a) * lookAt + nx * 2.5 * u, y + Math.sin(cam.a) * lookAt + ny * 2.5 * u, 0.6 + 0.5 * u + cam.z];
    } else {
      cam.fin = null;
      const ca0 = Math.cos(cam.a), sa0 = Math.sin(cam.a), ex = x - ca0 * CAM.back, ey = y - sa0 * CAM.back;
      eye = [ex, ey, Math.max(CAM.up + cam.z, world.elev(ex, ey) + 1.6)];
      target = [x + ca0 * CAM.look, y + sa0 * CAM.look, 0.4 + cam.z];
    }
    // Where the camera looks, flat: what is behind it is not drawn
    const look = Math.atan2(target[1] - eye[1], target[0] - eye[0]), ca = Math.cos(look), sa = Math.sin(look);
    mat4.perspective(proj, cam.fov, W / H, 1, sky.fog[1] + 40);
    mat4.lookAt(view, eye, target, [0, 0, 1]);
    mat4.multiply(vp, proj, view);

    // What the car leaves: tyre tracks while it slides or brakes hard, dust from loose ground
    const moved = !lastCar || lastCar.x !== car.x || lastCar.y !== car.y;
    lastCar = { x: car.x, y: car.y };
    const rear = [-1, 1].map(side => [x - c * CAR_L * 0.3 - s * side * CAR_W * 0.42, y - s * CAR_L * 0.3 + c * side * CAR_W * 0.42]);
    if (moved) {
      const marking = (car.slip > MARK_SLIP || (car.brake > 0.6 && car.speed > 4)) && !(z > 0);
      if (marking && prevRear) {
        for (let w = 0; w < 2; w++) {
          const o = head * 4;
          marks[o] = prevRear[w][0]; marks[o + 1] = prevRear[w][1]; marks[o + 2] = rear[w][0]; marks[o + 3] = rear[w][1]; markZ[head] = ge;
          head = (head + 1) % TRACKS; count = Math.min(TRACKS, count + 1);
        }
      }
      prevRear = marking ? rear : null;
      const w = g.track.pts[g.idx]?.w || 7;
      const dusty = (car.surface === 'gravel' || !g.onRoad || Math.abs(g.side) > w / 2 - 1.2) && !(z > 0);
      let rate = dusty ? Math.min(60, car.slip * 9) + (car.speed > 3 ? (car.throttle || 0) * car.speed * 0.6 : 0) : 0;
      if (quiet()) rate /= 2;
      owed += rate * dt;
      const dustCol = S.dust.map(v => v / 255);
      while (owed >= 1) {
        owed -= 1;
        const p = puffs[nextPuff]; nextPuff = (nextPuff + 1) % DUST;
        const [wx, wy] = rear[nextPuff % 2];
        Object.assign(p, { x: wx, y: wy, z: 0.3 + ge, vx: car.vx * 0.15 + (Math.random() - 0.5) * 2, vy: car.vy * 0.15 + (Math.random() - 0.5) * 2, vz: 0.6 + Math.random() * 0.8, age: 0, life: 0.8 + Math.random() * 0.8, r: 0.3 + Math.random() * 0.25, col: dustCol, grow: 1.6, alpha: 0.24 });
      }
    }
    // The drift's sparks from the rear wheels, the colour of the level its charge has reached (white
    // until the first): the charge read on the car itself (fewer with reduced motion)
    if (car.drifting && !(z > 0) && dt > 0) {
      sparkOwed += (g.driftLevel ? 26 : 10) * dt * (quiet() ? 0.4 : 1);
      const col = rgb(DRIFT_COLOURS[g.driftLevel]);
      while (sparkOwed >= 1) {
        sparkOwed -= 1;
        const b = bits[nextBit]; nextBit = (nextBit + 1) % BITS;
        const [wx, wy] = rear[nextBit % 2], a = Math.random() * Math.PI * 2;
        Object.assign(b, { x: wx, y: wy, z: ge + 0.15, floor: ge, vx: car.vx * 0.2 + Math.cos(a) * 2.5, vy: car.vy * 0.2 + Math.sin(a) * 2.5, vz: 1.5 + Math.random() * 2.5, age: 0, life: 0.25 + Math.random() * 0.25, r: 0.09, col, grow: 0, alpha: 1, fall: true });
      }
    }
    // A new crash: sparks and bits where it struck
    const hits = car.hits || [], damage = hits.length;
    while (seenHits < hits.length) {
      const hit = hits[seenHits++];
      const wx = x + c * hit.f - s * hit.l, wy = y + s * hit.f + c * hit.l;
      for (let i = 0; i < 16; i++) {
        const b = bits[nextBit]; nextBit = (nextBit + 1) % BITS;
        const a = Math.random() * Math.PI * 2, v = 3 + Math.random() * 8, spark = i % 2 === 0;
        Object.assign(b, { x: wx, y: wy, z: 0.7 + ge + z, floor: ge, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 2 + Math.random() * 4, age: 0, life: 0.35 + Math.random() * 0.5, r: spark ? 0.1 : 0.16, col: spark ? rgb(COLOURS.spark) : rgb(COLOURS.car, 0.8), grow: 0, alpha: 1, fall: true });
      }
    }
    // Smoke from the bonnet from the seventh crash, black near the end
    if (damage >= 7 && dt > 0) {
      smokeOwed += Math.min(18, (damage - 6) * 3) * dt * (quiet() ? 0.5 : 1);
      while (smokeOwed >= 1) {
        smokeOwed -= 1;
        const p = smoke[nextSmoke]; nextSmoke = (nextSmoke + 1) % SMOKE;
        const dark = damage >= 9;
        Object.assign(p, { x: x + c * CAR_L * 0.35, y: y + s * CAR_L * 0.35, z: ge + z + 1, vx: car.vx * 0.3 + (Math.random() - 0.5) * 0.6, vy: car.vy * 0.3 + (Math.random() - 0.5) * 0.6, vz: 1.2 + Math.random(), age: 0, life: 1 + Math.random(), r: 0.4, col: dark ? [0.14, 0.13, 0.13] : [0.6, 0.6, 0.62], grow: 2.5, alpha: 0.55 });
      }
    }
    for (const p of [...puffs, ...bits, ...smoke]) {
      if (p.age >= p.life) continue;
      p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 0.95; p.vy *= 0.95;
      if (p.fall) { p.vz -= 12 * dt; const f = (p.floor || 0) + 0.05; if (p.z < f) { p.z = f; p.vz *= -0.3; } }
    }

    // Drawing
    const skyTop = rgb(sky.top), low = rgb(sky.low);
    const sunL = Math.hypot(...sky.sun), sun = sky.sun.map(v => v / sunL);
    // The ambient light: the horizon's colour from above, the ground's own from below
    const ambient = [low.map(v => 0.36 + 0.34 * v), rgb(world.S.ground).map(v => 0.3 + 0.3 * v)];
    R.begin({ vp, eye, sun, fog: sky.fog, fogColour: low, skyTop, horizon: 0.1, ambient });
    // The chunks near the camera and not behind it
    const reach = sky.fog[1] + CHUNK * 0.75;
    for (const ch of world.chunks) {
      const dx = ch.x - eye[0], dy = ch.y - eye[1], d = Math.hypot(dx, dy);
      if (d > reach) continue;
      if (d > CHUNK && (dx * ca + dy * sa) / d < -0.3) continue;
      R.draw(ch.buf, { grain: 1 });
    }
    // The people: each fan near the camera where it stands, lifted while it jumps, its arms up when the
    // car is near; each grandstand tier rises to its feet in a wave
    const FAN_REACH = 110, F = MF;
    for (const f of world.fans) {
      const dx = f.x - eye[0], dy = f.y - eye[1], d = Math.hypot(dx, dy);
      if (d > FAN_REACH || (d > 20 && (dx * ca + dy * sa) / d < 0)) continue;
      const e = crowd.excite(f.x, f.y);
      mat4.pose(F, f.x, f.y, f.z + crowd.lift(f, now), f.h);
      R.draw(fanBufs[f.v % 32][e > 0.25 && !quiet() ? 1 : 0], { m: F });
    }
    for (const r of world.rows) {
      const dx = r.x - eye[0], dy = r.y - eye[1];
      if (Math.hypot(dx, dy) > reach) continue;
      const e = quiet() ? 0 : crowd.excite(r.x, r.y), wave = e * Math.abs(Math.sin(now / 170 - r.t * 0.9));
      mat4.pose(F, 0, 0, wave * 0.3, 0);
      R.draw(wave > 0.2 ? r.up : r.calm, { m: F });
    }
    // The pits' crew: on the apron facing the road, cheering and hopping once the car has come in
    // (finale.js); the marshal by the line, swinging the chequered flag as the car comes to it
    const done = g.mode === 'done';
    if (world.pit) {
      const pit = world.pit, toRoad = pit.h - pit.side * Math.PI / 2;
      const home = done && Math.hypot(pit.stop.x - x, pit.stop.y - y) < 30 && car.speed < 12;
      pit.crew.forEach((cw, i) => {
        if (Math.hypot(cw.x - eye[0], cw.y - eye[1]) > FAN_REACH) return;
        const hop = home && i && !quiet() ? 0.18 * Math.abs(Math.sin(now / 160 + i * 1.3)) : 0;
        mat4.pose(F, cw.x, cw.y, world.elev(cw.x, cw.y) + hop, toRoad);
        R.draw(crewBufs[i][home && i ? 1 : 0], { m: F });
      });
    }
    if (world.marshal) {
      const mk = world.marshal, L = g.track.length;
      if (Math.hypot(mk.x - eye[0], mk.y - eye[1]) < FAN_REACH * 1.5) {
        // (the chequered flag only on the last lap)
        const last = (g.lap || 0) >= (g.track.laps || 1) - 1 && g.gate >= g.track.gates.length - 1 && g.progress > L - 200;
        const waving = (done || last) && !quiet() ? 1 + Math.floor(((now % FLAG_MS) / FLAG_MS) * FLAG_STEPS) : done || last ? 1 : 0;
        mat4.pose(F, mk.x, mk.y, world.elev(mk.x, mk.y), mk.h);
        R.draw(flagBufs[waving], { m: F });
      }
    }
    // The tyre tracks, rebuilt from the ring
    if (count) {
      const m = new Mesh(), col = [0, 0, 0, 0.32];
      for (let i = 0; i < count; i++) {
        const o = ((head - 1 - i + TRACKS) % TRACKS) * 4;
        const ax = marks[o], ay = marks[o + 1], bx = marks[o + 2], by = marks[o + 3];
        const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * 0.12, ny = (bx - ax) / l * 0.12, mz = 0.065 + markZ[o / 4];
        m.quad([ax - nx, ay - ny, mz], [bx - nx, by - ny, mz], [bx + nx, by + ny, mz], [ax + nx, ay + ny, mz], col);
      }
      R.upload(dyn.marks, m);
      R.draw(dyn.marks, { lit: 0, depth: false });
    }
    // The gates ahead: the next one yellow, the later ones white, the finish chequered (a passed one is
    // behind the camera, or just over it: not drawn)
    g.track.gates.forEach((gt, i) => {
      if (i < g.gate) return;
      const finish = i === g.track.gates.length - 1;
      R.draw(gateBufs[i], { tint: finish ? [1, 1, 1, 1] : i === g.gate ? [...rgb(COLOURS.gateNext), 1] : [1, 1, 1, 0.85], lit: 0 });
    });

    // The animals that cross the road (animals.js), stepping while they move
    animalBufs ||= new Map();
    (g.track.animals || []).forEach((a, i) => {
      const p = animalAt(a, g.critters?.[i], g.t);
      if (Math.hypot(p.x - x, p.y - y) > 220) return;
      const step = p.moving && !quiet() ? Math.floor(now / (p.bolt ? 90 : 220)) % 2 : 0, key = a.kind + step;
      if (!animalBufs.has(key)) animalBufs.set(key, R.buffer(animalMesh(a.kind, step)));
      mat4.pose(MF, p.x, p.y, world.elev(p.x, p.y), p.h);
      R.draw(animalBufs.get(key), { m: MF, shine: 0.1 });
    });

    // The car: its shadow on the ground (further below while it flies), then its body and parts
    const darken = 1 - Math.min(0.45, damage * 0.045);
    mat4.pose(M, x, y, ge + 0.02, h, -pose.grade);
    R.draw(carBufs.shadow, { m: M, lit: 0, tint: [1, 1, 1, Math.max(0.25, 1 - z * 0.25)], depth: false });
    mat4.pose(M, x, y, ge + z, h, pose.pitch - pose.grade + (z > 0 && car.vz ? -car.vz * 0.02 : 0), pose.roll);
    R.draw(carBufs.body, { m: M, tint: [darken, darken, darken, 1], shine: 0.55 * darken });
    R.draw(carBufs.trim, { m: M, tint: [darken, darken, darken, 1], shine: 0.25 });
    R.draw(carBufs.glass, { m: M, tint: damage >= 3 ? [1.6, 1.6, 1.7, 1] : [1, 1, 1, 1], shine: 1 });
    R.draw(carBufs.lights, { m: M, lit: 0, tint: damage >= 5 ? [0.2, 0.2, 0.2, 1] : [1, 1, 1, 1] });
    const braking = car.brake > 0.05 && vf > 0.5;
    R.draw(carBufs.brake, { m: M, lit: 0, tint: [...rgb(reversing ? COLOURS.reverse : braking ? COLOURS.brakeOn : COLOURS.brakeOff), 1] });
    // The wheels: the front ones turn with the steering (steer +1 is right: the heading decreases)
    const steerA = -(car.steer || 0) * 0.5;
    for (const [fx, front] of [[CAR_L * 0.31, true], [-CAR_L * 0.3, false]]) for (const side of [-1, 1]) {
      mat4.pose(MW, fx, side * (CAR_W / 2 - 0.05), 0.36, front ? steerA : 0, pose.spin);
      mat4.multiply(MW, M, MW);
      R.draw(front ? carBufs.wheelFront : carBufs.wheelBack, { m: MW, shine: 0.3 });
    }

    // The ghost (ghost.js): the record's car, see-through and pale, where it was at this time. One clean
    // body: its depth is laid first and its colour drawn over it, so only its nearest faces show (drawn
    // see-through in one pass, its far side and wheels showed through it, like a second car). It fades
    // as it comes between the camera and the car, so it never fills the screen just behind the car.
    // Over it, the driver's name when it is a real player's run (ghost-label.js).
    let named = false;
    if (ghost && Math.hypot(ghost.x - x, ghost.y - y) > 0.5) {
      const tx = x - eye[0], ty = y - eye[1], d2 = tx * tx + ty * ty || 1;
      const along = ((ghost.x - eye[0]) * tx + (ghost.y - eye[1]) * ty) / d2;   // 1 at the car, 0 at the camera
      const fade = Math.min(1, Math.max(0, (along - 0.45) / 0.4));
      if (fade > 0) {
        const GT = [1.35, 1.35, 1.55, 0.36 * fade];
        mat4.pose(MF, ghost.x, ghost.y, ghost.z, ghost.h, ghost.pitch);
        const wheels = fn => { for (const [fx, front] of [[CAR_L * 0.31, true], [-CAR_L * 0.3, false]]) for (const side of [-1, 1]) {
          mat4.pose(MW, fx, side * (CAR_W / 2 - 0.05), 0.36, 0, 0); mat4.multiply(MW, MF, MW); fn(front ? carBufs.wheelFront : carBufs.wheelBack);
        } };
        for (const part of ['body', 'trim', 'glass']) R.draw(carBufs[part], { m: MF, colour: false });
        wheels(b => R.draw(b, { m: MW, colour: false }));
        for (const part of ['body', 'trim', 'glass']) R.draw(carBufs[part], { m: MF, tint: GT, depth: false });
        wheels(b => R.draw(b, { m: MW, tint: GT, depth: false }));
        if (ghost.name) {
          const p = [ghost.x, ghost.y, ghost.z + 2.1, 1], q = [0, 0, 0, 0];
          for (let r = 0; r < 4; r++) q[r] = vp[r] * p[0] + vp[4 + r] * p[1] + vp[8 + r] * p[2] + vp[12 + r] * p[3];
          if (q[3] > 0.1) { label.show(ghost.name, (q[0] / q[3] + 1) / 2 * W, (1 - q[1] / q[3]) / 2 * H, fade); named = true; }
        }
      }
    }
    if (!named) label.hide();

    // The particles last: camera-facing squares, with the boost's flame behind the car
    const rx = -sa, ry = ca;                       // the camera's right, flat
    const m = new Mesh();
    // A soft-edged puff: a hexagon facing the camera
    const square = (px, py, pz, r, col) => {
      const P = i => { const a = i / 6 * Math.PI * 2; return [px + rx * Math.cos(a) * r, py + ry * Math.cos(a) * r, pz + Math.sin(a) * r]; };
      for (let i = 0; i < 6; i++) m.tri([px, py, pz], P(i), P(i + 1), col);
    };
    for (const p of [...puffs, ...smoke, ...bits]) {
      if (p.age >= p.life) continue;
      const u = p.age / p.life, r = p.r * (1 + u * (p.grow || 0));
      square(p.x, p.y, p.z, r, [...p.col, (p.alpha ?? 1) * (1 - u)]);
    }
    if (g.boost > 0) {
      const fl = rgb(DRIFT_COLOURS[g.boostLevel] || COLOURS.boost), bx = x - c * (CAR_L / 2 + 0.4), by = y - s * (CAR_L / 2 + 0.4);
      for (let i = 0; i < 4; i++) square(bx - c * i * 0.45, by - s * i * 0.45, ge + z + 0.6, 0.35 - i * 0.06 + Math.random() * 0.08, [...fl, 0.8 - i * 0.18]);
    }
    if (m.count) { R.upload(dyn.parts, m); R.draw(dyn.parts, { lit: 0, depth: false }); }
    confetti(rx, ry);
  }

  /** The crowd's confetti (small squares turning as they flutter) and streamers (ribbons along their tails). */
  function confetti(rx, ry) {
    if (!crowd.parts.length) return;
    const m = new Mesh();
    for (const p of crowd.parts) {
      const fade = Math.min(1, (p.life - p.age) / (p.life * 0.25)), col = rgb(p.col), sh = 0.55 + 0.45 * Math.abs(Math.cos(p.spin));
      const tint = [col[0] * sh, col[1] * sh, col[2] * sh, fade];
      if (p.kind === 'confetti') {
        const w = p.w, cs = Math.cos(p.spin), sn = Math.sin(p.spin);
        const A = [rx * w * cs, ry * w * cs, w * sn], B = [-ry * w * 0.7 * sn, rx * w * 0.7 * sn, w * 0.7 * cs];
        const P = (a, b) => [p.x + A[0] * a + B[0] * b, p.y + A[1] * a + B[1] * b, p.z + A[2] * a + B[2] * b];
        m.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), tint);
      } else if (p.tail.length > 1) {
        const pts = [[p.x, p.y, p.z], ...p.tail];
        for (let j = 0; j + 1 < pts.length; j++) {
          const w0 = p.w * (0.35 + 0.65 * Math.abs(Math.sin(p.spin + j * 0.8))), w1 = p.w * (0.35 + 0.65 * Math.abs(Math.sin(p.spin + (j + 1) * 0.8)));
          const [a, b] = [pts[j], pts[j + 1]];
          m.quad([a[0] - rx * w0, a[1] - ry * w0, a[2]], [a[0] + rx * w0, a[1] + ry * w0, a[2]], [b[0] + rx * w1, b[1] + ry * w1, b[2]], [b[0] - rx * w1, b[1] - ry * w1, b[2]], tint);
        }
      }
    }
    if (m.count) { R.upload(dyn.confetti, m); R.draw(dyn.confetti, { lit: 0 }); }
  }

  function dispose() {
    label.dispose();
    if (world && !R.lost) { world.chunks.forEach(ch => R.free(ch.buf)); world.rows.forEach(r => { R.free(r.calm); R.free(r.up); }); }
    R.dispose();
  }

  return { draw, resize, dispose, kind: '3d', stats: () => ({ chunks: world?.chunks.length || 0 }) };
}
