// node public/panel/ux.test.mjs — pure tests for the panel-ux lab improvements (changes 1–4)
import assert from 'node:assert/strict';
import { SECCIONES } from './rutas.js';
import {
  LIVE_SECTIONS, RANGE_HIDDEN, MOBILE_TABS, DESKTOP_GROUPS, MOBILE_MORE_GROUPS,
  shouldDeferRender, needsReply, countNeedsReply, filterFeedbackRows, attentionItems, jumpResults,
} from './ux.js';

// 1. Navigation group completeness: zero orphaned or duplicated sections
{
  const expected = [...SECCIONES, 'labs'].sort();
  const desk = DESKTOP_GROUPS.flatMap(([, secs]) => secs);
  assert.equal(desk.length, new Set(desk).size, 'DESKTOP_GROUPS has no duplicate sections');
  assert.deepEqual([...desk].sort(), expected, 'DESKTOP_GROUPS covers every section + labs');

  const mob = [...MOBILE_TABS, ...MOBILE_MORE_GROUPS.flatMap(([, secs]) => secs)];
  assert.equal(mob.length, new Set(mob).size, 'MOBILE_TABS + MOBILE_MORE_GROUPS has no duplicates');
  assert.deepEqual([...mob].sort(), expected, 'MOBILE_TABS + MOBILE_MORE_GROUPS covers every section + labs');

  // Controls stays separate from Diagnostics on both desktop and mobile
  const deskControls = DESKTOP_GROUPS.find(([t]) => t === 'Controls')?.[1];
  assert.deepEqual(deskControls, ['campanas', 'llaves', 'labs']);
  const mobControls = MOBILE_MORE_GROUPS.find(([t]) => t === 'Controls')?.[1];
  assert.deepEqual(mobControls, ['campanas', 'llaves', 'labs']);
}

// 2. Smart live-update deferral
{
  // User actions and initial loads always render immediately
  assert.equal(shouldDeferRender({ sec: 'wbr', source: 'user', hasSelection: true }), false);
  assert.equal(shouldDeferRender({ sec: 'wbr', source: 'live', loaded: false }), false);

  // Analytical views defer background ticks
  assert.equal(shouldDeferRender({ sec: 'wbr', source: 'live', loaded: true }), true);
  assert.equal(shouldDeferRender({ sec: 'feedback', source: 'live', loaded: true }), true);
  assert.equal(shouldDeferRender({ sec: 'pantallas', source: 'live', loaded: true }), true);
  assert.equal(shouldDeferRender({ sec: 'perfil', source: 'live', loaded: true }), true);

  // Live views redraw unless user is selecting text, editing an input, or has a dialog open
  for (const sec of LIVE_SECTIONS) {
    assert.equal(shouldDeferRender({ sec, source: 'live', loaded: true }), false, `${sec} stays live`);
  }
  assert.equal(shouldDeferRender({ sec: 'resumen', source: 'live', hasSelection: true }), true);
  assert.equal(shouldDeferRender({ sec: 'timeline', source: 'live', dialogOpen: true }), true);
  assert.equal(shouldDeferRender({ sec: 'ahora', source: 'live', inputFocused: true }), true);
}

// 3. Context-aware Range visibility
{
  for (const s of ['wbr', 'reporte', 'feedback', 'llaves', 'ahora']) assert.ok(RANGE_HIDDEN.has(s));
  for (const s of ['resumen', 'grupo', 'usuarios', 'trafico', 'campanas']) assert.ok(!RANGE_HIDDEN.has(s));
}

// 4. Feedback inbox filtering (stage KPI tiles, needs-reply chip, search query)
{
  const rows = [
    { id: '1', stage: 'new', email: 'a***@b.com', replied: false, text: 'Button is cut off', name: 'Ana', game: 'x-game', issue: null, tipo: 'problema', channel: 'app' },
    { id: '2', stage: 'open', email: '', replied: false, text: 'Great puzzle!', name: 'Luis', game: 'y-game', issue: 42, tipo: 'sugerencia', channel: 'app' },
    { id: '3', stage: 'merged', email: 'c***@d.com', replied: false, text: 'Fix timer please', name: 'Cata', game: 'z-game', issue: 99, tipo: 'problema', channel: 'email' },
    { id: '4', stage: 'closed', email: 'e***@f.com', replied: false, text: 'Old closed item', name: 'Eva', game: 'x-game', issue: 10, tipo: 'otro', channel: 'app' },
    { id: '5', stage: 'open', email: 'g***@h.com', replied: true, text: 'Already answered', name: 'Gil', game: 'y-game', issue: 55, tipo: 'idea', channel: 'email' },
  ];

  assert.equal(needsReply(rows[0]), true);
  assert.equal(needsReply(rows[1]), false);
  assert.equal(needsReply(rows[2]), true);
  assert.equal(needsReply(rows[3]), false); // closed
  assert.equal(needsReply(rows[4]), false); // already replied
  assert.equal(countNeedsReply(rows), 2);

  // Default open bucket excludes closed
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'open' }).map(r => r.id), ['1', '2', '3', '5']);
  // Exact stage overrides bucket
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'open', stage: 'closed' }).map(r => r.id), ['4']);
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'open', stage: 'merged' }).map(r => r.id), ['3']);
  // Needs reply chip
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'all', onlyNeedsReply: true }).map(r => r.id), ['1', '3']);
  // Search by text, name, issue #, and translated game name
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'all', query: '#99' }).map(r => r.id), ['3']);
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'all', query: 'cata' }).map(r => r.id), ['3']);
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'all', query: 'puzzle' }).map(r => r.id), ['2']);
  assert.deepEqual(filterFeedbackRows(rows, { bucket: 'all', query: 'alpha', gameName: id => (id === 'x-game' ? 'Alpha Game' : id) }).map(r => r.id), ['1', '4']);
}

// 5. Summary "Needs attention" items
{
  assert.deepEqual(attentionItems({}), []);

  const items = attentionItems({
    feedbackRows: [
      { stage: 'new', email: '', replied: false },
      { stage: 'merged', email: 'x***@y.com', replied: false },
    ],
    flags: { f1: { state: 'lab' }, f2: { state: 'all' } },
    flagsReady: { f1: { ready: true }, f2: { ready: true }, f3: { ready: false } },
    splashOverlaps: [{ a: 'one', b: 'two' }],
    pushBehind: false,
    heartbeatMaxGap: 22,
  });
  assert.deepEqual(items.map(i => i.id), ['feedback', 'labs-ready', 'splash-overlap', 'heartbeat']);
  assert.match(items[0].label, /1 new/);
  assert.match(items[0].label, /1 awaiting reply/);
  assert.match(items[1].label, /1 lab flag ready/);
  assert.match(items[2].label, /1 splash campaign overlap/);
  assert.match(items[3].label, /22 min/);

  // Launched flag (`all`) does not trigger ready-to-launch alert
  const launchedOnly = attentionItems({ flags: { f1: { state: 'all' } }, flagsReady: { f1: { ready: true } } });
  assert.deepEqual(launchedOnly, []);
}

// 6. Quick Jump search
{
  const data = {
    sections: [
      { id: 'resumen', icon: '📊', label: 'Summary', group: 'Daily' },
      { id: 'salud', icon: '🩺', label: 'Health', group: 'Diagnostics' },
      { id: 'campanas', icon: '📣', label: 'Campaigns', group: 'Controls' },
      { id: 'labs', icon: '🧪', label: 'Labs', group: 'Controls', href: '../labs/' },
    ],
    games: [
      { id: 'g1', slug: 'alpha', emoji: '🎯', label: 'Alpha', es: 'Alfa' },
      { id: 'g2', slug: 'beta', emoji: '🧩', label: 'Beta', es: 'Beta' },
    ],
    cups: [{ code: 'OFICI', name: 'Office Cup', alias: 'oficina' }],
    rooms: [{ code: 'ABCD', game: 'g1', gameLabel: 'Alpha', players: ['Ana', 'Leo'] }],
  };

  // Empty query gives sensible defaults
  const def = jumpResults('', data);
  assert.ok(def.some(r => r.sec === 'resumen'));
  assert.ok(def.some(r => r.kind === 'cup' && r.args[0] === 'OFICI'));

  // Keyword hint match ("errors" -> Health)
  const err = jumpResults('errors', data);
  assert.equal(err[0].sec, 'salud');

  // Game match by Spanish name or English label
  assert.equal(jumpResults('alfa', data)[0].sec, 'juego');

  // Cup match by alias
  assert.equal(jumpResults('oficina', data)[0].args[0], 'OFICI');

  // Unloaded 5-letter cup code offers direct lookup
  const cupDirect = jumpResults('QWERT', data);
  assert.equal(cupDirect[0].kind, 'cup-lookup');
  assert.equal(cupDirect[0].lookupCup, 'QWERT');

  // Unloaded 4-letter room code offers direct jump
  const roomDirect = jumpResults('WXYZ', data);
  assert.equal(roomDirect[0].sec, 'sala');
  assert.equal(roomDirect[0].args[0], 'WXYZ');
}

console.log('✓ panel ux: all assertions green');
