/**
 * Pure UX helpers for the owner's panel behind the `panel-ux` lab flag (lab: #seccion-panel-ux):
 * 1. Smart live-update deferral (keeps analytical views, text selection, open dialogs and inputs calm)
 * 2. Grouped navigation for desktop sidebar and mobile ☰ More sheet (splitting Controls from Diagnostics)
 * 3. Context-aware Range visibility and ⌘K / 🔍 Quick Jump search across sections, games, cups and rooms
 * 4. Actionable Summary alerts ("Needs attention") and Feedback inbox filters (stage, needs-reply, search)
 *
 * Pure and without DOM, tested with node (`node public/panel/ux.test.mjs`).
 */
import { FILTERS } from './feedback.js';

/** Sections where live 30 s ticks and background Firebase updates are useful in real time. */
export const LIVE_SECTIONS = new Set(['ahora', 'resumen', 'timeline', 'sala', 'torneo']);

/** Sections that ignore the Range picker, so the dropdown should stay hidden there. */
export const RANGE_HIDDEN = new Set(['wbr', 'reporte', 'feedback', 'llaves', 'ahora']);

/** Mobile bottom bar's four direct tabs (5th slot is ☰ More). */
export const MOBILE_TABS = ['resumen', 'wbr', 'timeline', 'feedback'];

/** Desktop sidebar groups: every section in SECCIONES plus Labs, grouped by task. */
export const DESKTOP_GROUPS = [
  ['Daily', ['resumen', 'wbr', 'timeline', 'feedback']],
  ['Games', ['reporte', 'torneo', 'unoaldia']],
  ['Players', ['grupo', 'individuales', 'usuarios', 'perfil']],
  ['Diagnostics', ['trafico', 'pantallas', 'salud']],
  ['Controls', ['campanas', 'llaves', 'labs']],
];

/** Mobile ☰ More sheet groups: everything outside MOBILE_TABS, keeping Controls apart from Diagnostics. */
export const MOBILE_MORE_GROUPS = [
  ['Games', ['reporte', 'torneo', 'unoaldia']],
  ['Players', ['grupo', 'individuales', 'usuarios', 'perfil']],
  ['Diagnostics', ['trafico', 'pantallas', 'salud']],
  ['Controls', ['campanas', 'llaves', 'labs']],
];

/**
 * Whether a live background redraw should wait for the owner to press Refresh instead of wiping the DOM.
 * User actions (clicks, navigation, filter changes) and initial loads always draw right away.
 */
export function shouldDeferRender({ sec = 'resumen', source = 'user', hasSelection = false, dialogOpen = false, inputFocused = false, loaded = true } = {}) {
  if (source !== 'live' || !loaded) return false;
  if (hasSelection || dialogOpen || inputFocused) return true;
  return !LIVE_SECTIONS.has(sec);
}

/** Whether a feedback row is still open and waiting for an email reply. */
export const needsReply = r => Boolean(r && r.email && !r.replied && r.stage !== 'closed');

/** Count of open feedback rows where the player left an email and has not been replied to yet. */
export const countNeedsReply = (rows = []) => rows.filter(needsReply).length;

/**
 * Filters feedback rows for the inbox view:
 * - `stage` (when a stage KPI tile is pressed) narrows to that exact stage; otherwise `bucket` (`open`/`closed`/`all`) applies.
 * - `onlyNeedsReply` keeps only non-closed messages waiting for an email reply.
 * - `query` matches text, sender name, game id/label or issue number (case-insensitive).
 */
export function filterFeedbackRows(rows = [], { bucket = 'open', stage = null, onlyNeedsReply = false, query = '', gameName = null } = {}) {
  const keepBucket = FILTERS[bucket] || FILTERS.all;
  const q = String(query || '').trim().toLowerCase();
  return rows.filter(r => {
    if (stage ? r.stage !== stage : !keepBucket(r.stage)) return false;
    if (onlyNeedsReply && !needsReply(r)) return false;
    if (!q) return true;
    const gameLabel = gameName ? String(gameName(r.game) || '') : '';
    const haystack = [r.text, r.name, r.game, gameLabel, r.issue ? `#${r.issue}` : '', r.tipo, r.channel].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Actionable items shown at the top of 📊 Summary only when something needs the owner's attention.
 * Empty when everything is quiet and healthy.
 */
export function attentionItems({
  feedbackRows = [],
  flags = {},
  flagsReady = {},
  flagState = (f, id) => f?.[id]?.state || 'lab',
  splashOverlaps = [],
  pushBehind = false,
  heartbeatMaxGap = 0,
} = {}) {
  const items = [];
  const newFb = feedbackRows.filter(r => r.stage === 'new').length;
  const replyFb = countNeedsReply(feedbackRows);
  if (newFb > 0 || replyFb > 0) {
    const parts = [];
    if (newFb > 0) parts.push(`${newFb} new`);
    if (replyFb > 0) parts.push(`${replyFb} awaiting reply`);
    items.push({
      id: 'feedback',
      tone: 'warn',
      icon: '💬',
      label: `Feedback: ${parts.join(' · ')}`,
      action: { sec: 'feedback', fbStage: newFb > 0 && !replyFb ? 'new' : null, fbNeedsReply: replyFb > 0 && !newFb },
    });
  }
  const readyIds = Object.entries(flagsReady || {})
    .filter(([id, v]) => v && v.ready && flagState(flags, id) === 'lab')
    .map(([id]) => id);
  if (readyIds.length > 0) {
    items.push({
      id: 'labs-ready',
      tone: 'info',
      icon: '🚀',
      label: `${readyIds.length} lab flag${readyIds.length === 1 ? '' : 's'} ready to launch`,
      href: '../labs/',
    });
  }
  if (splashOverlaps.length > 0) {
    items.push({
      id: 'splash-overlap',
      tone: 'warn',
      icon: '📣',
      label: `${splashOverlaps.length} splash campaign overlap${splashOverlaps.length === 1 ? '' : 's'}`,
      action: { sec: 'campanas', campTab: 'splash' },
    });
  }
  if (pushBehind || heartbeatMaxGap > 15) {
    items.push({
      id: 'heartbeat',
      tone: 'bad',
      icon: '🔔',
      label: pushBehind ? 'Push heartbeat behind' : `Push gap ${heartbeatMaxGap} min`,
      action: { sec: 'torneo' },
    });
  }
  return items;
}

/** Extra English search aliases so ⌘K finds sections by intent, not only exact title. */
const SECTION_HINTS = {
  resumen: 'home overview kpi pulse now live',
  wbr: 'weekly business review report monday sunday',
  reporte: 'games report weekly breakdown',
  timeline: 'events feed stream log activity',
  grupo: 'multiplayer rooms party pass phone',
  individuales: 'solo single player difficulty',
  torneo: 'cup tournament notifications push heartbeat',
  unoaldia: 'daily streak season',
  usuarios: 'audience retention cohorts countries languages',
  perfil: 'profile badges accounts achievements',
  trafico: 'visits referrers utm shares viral',
  pantallas: 'screens viewport width height mobile devices',
  salud: 'health errors crashes failures bugs latency',
  feedback: 'inbox messages emails reports issues',
  campanas: 'campaigns splash skins features coffee banner',
  llaves: 'lab keys testers links invite',
  labs: 'flags experiments launch prototypes',
};

const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/**
 * Pure search for the ⌘K / 🔍 Quick Jump dialog.
 * Returns up to `limit` results ordered by relevance: sections, games, cups, rooms and direct code lookups.
 */
export function jumpResults(rawQuery, { sections = [], games = [], cups = [], rooms = [], limit = 12 } = {}) {
  const raw = String(rawQuery || '').trim();
  const q = norm(raw);
  const out = [];

  if (!q) {
    for (const s of sections.slice(0, 8)) out.push({ kind: 'section', icon: s.icon, title: s.label, sub: s.group || 'Section', sec: s.id, href: s.href || null });
    for (const c of cups.slice(0, 2)) out.push({ kind: 'cup', icon: '🏆', title: c.name || c.code, sub: `Cup · ${c.code}${c.alias ? ` · /${c.alias}` : ''}`, sec: 'torneo', args: [c.code] });
    for (const r of rooms.slice(0, 2)) out.push({ kind: 'room', icon: '📡', title: r.code, sub: `Room · ${r.gameLabel || r.game || ''}`, sec: 'sala', args: [r.code] });
    return out.slice(0, limit);
  }

  const scoreMatch = (primary, secondary = '') => {
    const p = norm(primary);
    const s = norm(secondary);
    if (p === q) return 100;
    if (p.startsWith(q)) return 80;
    if (p.includes(q)) return 60;
    if (s.includes(q)) return 35;
    return 0;
  };

  const candidates = [];
  for (const s of sections) {
    const sc = scoreMatch(s.label, `${s.id} ${s.group || ''} ${SECTION_HINTS[s.id] || ''}`);
    if (sc) candidates.push({ sc: sc + 10, kind: 'section', icon: s.icon, title: s.label, sub: s.group || 'Section', sec: s.id, href: s.href || null });
  }
  for (const g of games) {
    const sc = scoreMatch(g.label, `${g.id} ${g.slug || ''} ${g.es || ''}`);
    if (sc) candidates.push({ sc, kind: 'game', icon: g.emoji || '🎮', title: g.label, sub: 'Game card', sec: 'juego', args: [g.id] });
  }
  const matchedCupCodes = new Set();
  for (const c of cups) {
    const sc = scoreMatch(c.name || c.code, `${c.code} ${c.alias || ''}`);
    if (sc) {
      matchedCupCodes.add(String(c.code || '').toUpperCase());
      candidates.push({ sc: sc + 5, kind: 'cup', icon: '🏆', title: c.name || c.code, sub: `Cup · ${c.code}${c.alias ? ` · /${c.alias}` : ''}`, sec: 'torneo', args: [c.code] });
    }
  }
  const matchedRoomCodes = new Set();
  for (const r of rooms) {
    const sc = scoreMatch(r.code, `${r.gameLabel || r.game || ''} ${(r.players || []).join(' ')}`);
    if (sc) {
      matchedRoomCodes.add(String(r.code || '').toUpperCase());
      candidates.push({ sc: sc + 5, kind: 'room', icon: '📡', title: r.code, sub: `Room · ${r.gameLabel || r.game || ''}`, sec: 'sala', args: [r.code] });
    }
  }

  candidates.sort((a, b) => b.sc - a.sc || a.title.localeCompare(b.title));
  const picked = candidates.slice(0, limit).map(({ sc, ...rest }) => rest);

  // Direct lookup fallback for a 5-letter cup code or 4-letter room code not yet in the loaded window
  // Appended after real matches so 4/5-letter words (e.g. "dudo", "tango", "users") keep real hits first
  const upper = raw.replace(/^\//, '').toUpperCase();
  if (/^[A-Z]{5}$/.test(upper) && !matchedCupCodes.has(upper)) {
    picked.push({ kind: 'cup-lookup', icon: '🏆', title: `Open cup ${upper}`, sub: 'Look up by code', lookupCup: upper });
  } else if (/^[A-Z]{4}$/.test(upper) && !matchedRoomCodes.has(upper)) {
    picked.push({ kind: 'room', icon: '📡', title: `Open room ${upper}`, sub: 'Jump to room card', sec: 'sala', args: [upper] });
  } else if (/^[a-z0-9-]{3,24}$/i.test(raw.replace(/^\//, '')) && picked.length === 0) {
    const alias = raw.replace(/^\//, '').toLowerCase();
    picked.push({ kind: 'cup-lookup', icon: '🏆', title: `Look up cup /${alias}`, sub: 'Search by custom cup link', lookupCup: alias });
  }

  return picked.slice(0, limit);
}
