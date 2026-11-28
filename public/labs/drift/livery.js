/**
 * Drift: the player's car, its colour and its number (the redesign B1; the owner, 2026-11-28: «el auto:
 * color y número»). Chosen on the cover, kept on this phone, painted on the car in both views (and so on
 * the record's ghost, which is drawn with the same car).
 *
 *   COLOURS                      the paints to choose from (id → the body's colour); pink is the car's own
 *   NUMBER                       the numbers to choose from, 1…99; 17 is the car's own
 *   load(storage) / save(l)      the livery kept on this phone: { colour, number }
 *   shades(hex)                  the shades a body colour needs (car2d.js, car3d.js): light, dark, deep, roof…
 *   current() / choose(l)        the livery in use (read once from the phone) / a new one, kept
 *   key(l)                       one string per livery (the scenes redraw the car when it changes)
 */
export const COLOURS = { pink: '#ff2e88', red: '#e8302a', orange: '#ff8a1f', green: '#22b35e', blue: '#2f6bff', black: '#2a2a33' };
export const NUMBER = { min: 1, max: 99 };
export const DEFAULT = { colour: 'pink', number: 17 };
const KEY = 'juegos-de-salon:drift:livery';

/** A livery read back sound: an unknown colour or a number out of range falls back to the car's own. */
export function clean(l) {
  const colour = COLOURS[l?.colour] ? l.colour : DEFAULT.colour;
  const n = Math.round(Number(l?.number));
  return { colour, number: n >= NUMBER.min && n <= NUMBER.max ? n : DEFAULT.number };
}

export function load(storage = globalThis.localStorage) {
  try { return clean(JSON.parse(storage.getItem(KEY) || 'null')); } catch (_) { return { ...DEFAULT }; }
}
export function save(l, storage = globalThis.localStorage) {
  try { storage.setItem(KEY, JSON.stringify(clean(l))); } catch (_) {}
}

let now = null;
export const current = () => (now ||= load());
export function choose(l) { now = clean(l); save(now); return now; }

export const key = l => `${l.colour}:${l.number}`;

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const css = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
/** `a` moved towards `b` by k (0…1), as hex. */
export const mixHex = (a, b, k) => css(hex(a).map((v, i) => v + (hex(b)[i] - v) * k));

/** The shades of a body colour: lit, in shadow, deepest, the roof, the wing, the mirrors, and the dark lines over it. */
export function shades(body) {
  const [r, g, b] = hex(mixHex(body, '#000000', 0.75));
  return {
    body, light: mixHex(body, '#ffffff', 0.45), dark: mixHex(body, '#000000', 0.31), deep: mixHex(body, '#000000', 0.52),
    roof: mixHex(body, '#000000', 0.1), spoiler: mixHex(body, '#000000', 0.2), mirror: mixHex(body, '#000000', 0.14),
    seam: `rgba(${r}, ${g}, ${b}, 0.45)`, outline: `rgba(${r >> 1}, ${g >> 1}, ${b >> 1}, 0.85)`, shade: `${r}, ${g}, ${b}`,
  };
}
