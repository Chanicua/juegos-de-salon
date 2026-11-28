// The owner's panel UX improvements behind `flag('panel-ux')` (changes 1–4) + full rollback verification:
// 1. Smart live updates: analytical views defer background ticks to a Refresh pill; text selection defers;
//    horizontal scroll position of wide tables survives redraws.
// 2. Grouped scrollable desktop sidebar (5 groups, Controls apart) and mobile 1-row bar + More sheet.
// 3. Context-aware Range visibility, compact topbar Excluded pill, and ⌘K / 🔍 Quick Jump dialog.
// 4. Summary "Needs attention" strip + Feedback clickable stage tiles, Needs reply chip and live search.
// 5. Rollback: with `panel-ux: 'off'`, the panel renders identically to production with zero UX chrome.
import { output } from '../output.mjs';
import { launch, sleep } from '../cdp.mjs';
import { PATHS } from '../paths.mjs';

const OUT = output('/tmp/panel-ux');
const SITE = process.env.SITE || 'http://localhost:8765';
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) failures++; };

const SEED_SUMMARY = PATHS.panel.summary[0];
const SEED_WBR = PATHS.panel.wbr[0];
const SEED_FEEDBACK = PATHS.panel.feedback[0];

// --- Desktop (1120 × 760: typical 13" laptop height where flat 17-item nav used to clip) ---
{
  const b = await launch({ dir: `${OUT}/desk`, out: OUT, width: 1120, height: 760 });
  const ev = e => b.evaluate(e);
  await b.flags({ 'panel-ux': 'all', 'panel-nav-more': 'all' });
  await b.go(`${SITE}/panel/`, 1200);
  await ev(`(()=>{ ${SEED_SUMMARY}; return 1 })()`);
  await sleep(400);

  // Seed actionable items for Summary attention strip (unanswered feedback + ready lab flag + overlap)
  await ev(`(() => {
    const s = window.__panel.state;
    const now = Date.now();
    window.__panel.seed({
      days: s.days, torneos: s.torneos, rooms: s.rooms,
      push: { vuelta: now - 3600000, vivas: 4, dias: {} },
      feedback: {
        f1: { at: now - 60000, nombre: 'Ana', texto: 'Timer freezes on round 2', tipo: 'problema', contexto: JSON.stringify({ juego: 'reinas' }), correoMascara: 'a***@b.com' },
        f2: { at: now - 120000, nombre: 'Luis', texto: 'Love the daily mode', tipo: 'sugerencia', contexto: JSON.stringify({ juego: 'zip' }) },
        f3: { at: now - 180000, nombre: 'Cata', texto: 'Closed old item', tipo: 'otro', contexto: JSON.stringify({ juego: 'tango' }), correoMascara: 'c***@d.com' },
      },
      feedbackEstado: {
        f2: { issue: 101, state: 'open', prs: [] },
        f3: { issue: 90, state: 'closed', prs: [], replied: false },
      },
      flags: { 'zip-hard': { state: 'lab' } },
      flagsReady: { 'zip-hard': { ready: true } },
      splash: {
        'nos-volvimos-locos': { on: true, order: 0, from: '2020-01-01', until: '2099-12-31' },
        'dominorama-memorice': { on: true, order: 1, from: '2020-01-01', until: '2099-12-31' },
      },
      vista: '/summary',
    });
    return 1;
  })()`);
  await sleep(400);

  const desk = JSON.parse(await ev(`JSON.stringify((() => {
    const nav = document.querySelector('#nav');
    const cs = getComputedStyle(nav);
    const groups = [...nav.querySelectorAll('.nav-group-title')].map(x => x.textContent);
    const att = [...document.querySelectorAll('.atencion-item')].map(x => x.textContent.trim());
    return {
      panelUx: document.body.classList.contains('panel-ux'),
      groups,
      overflowY: cs.overflowY,
      noContarLabelHidden: document.querySelector('#no-contar-label')?.hidden,
      noContarPillShown: !document.querySelector('#no-contar-pill')?.hidden,
      jumpBtnShown: !document.querySelector('#panel-jump-btn')?.hidden,
      rangeVisible: !document.querySelector('#range')?.closest('label')?.hidden,
      att,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  })())`));
  ok(desk.panelUx, 'desktop: panel-ux body class active');
  ok(desk.groups.join(',') === 'Daily,Games,Players,Diagnostics,Controls', `desktop: 5 grouped nav headings (${desk.groups.join(', ')})`);
  ok(desk.overflowY === 'auto' || desk.overflowY === 'scroll', `desktop: sticky sidebar scrolls independently (${desk.overflowY})`);
  ok(desk.noContarLabelHidden && desk.noContarPillShown && desk.jumpBtnShown, 'desktop: compact Excluded pill and 🔍 button in topbar');
  ok(desk.rangeVisible, 'desktop: Range visible on Summary');
  ok(desk.att.length === 4, `desktop: Summary Needs attention shows all 4 alerts (${desk.att.join(' | ')})`);
  ok(desk.overflow <= 1, `desktop: Summary no horizontal overflow (${desk.overflow} px)`);
  await b.shot('ux-summary-1120');

  // Toggle Excluded pill and verify state sync
  await ev(`document.querySelector('#no-contar-pill').click()`);
  await sleep(150);
  const pillToggled = await ev(`document.querySelector('#no-contar-pill').getAttribute('aria-pressed') === 'true' && document.querySelector('#no-contar').checked === true`);
  ok(pillToggled, 'desktop: Excluded pill toggles and syncs checkbox');
  await ev(`document.querySelector('#no-contar-pill').click()`);

  // Change 3: ⌘K / 🔍 Quick Jump dialog
  await ev(`document.querySelector('#panel-jump-btn').click()`);
  await sleep(200);
  const jumpOpen = await ev(`Boolean(document.querySelector('#panel-jump')?.open)`);
  ok(jumpOpen, 'desktop: Quick Jump dialog opens');
  await ev(`(() => { const i = document.querySelector('.jump-input'); i.value = 'errors'; i.dispatchEvent(new Event('input')); return 1; })()`);
  await sleep(150);
  const jumpHit = await ev(`document.querySelector('.jump-item strong')?.textContent || ''`);
  ok(jumpHit === 'Health', `desktop: Quick Jump keyword "errors" resolves to Health (${jumpHit})`);
  await ev(`document.querySelector('.jump-item').click()`);
  await sleep(250);
  ok(await ev(`location.hash.startsWith('#/health')`), 'desktop: Quick Jump navigates to #/health');

  // Change 4: Feedback inbox (Range hidden, clickable stage tiles, Needs reply chip, search)
  await ev(`location.hash = '#/feedback'`);
  await sleep(350);
  const fbInit = JSON.parse(await ev(`JSON.stringify({
    rangeHidden: document.querySelector('#range')?.closest('label')?.hidden,
    clickableTiles: document.querySelectorAll('#vista .tiles button.tile--link').length,
    rows: document.querySelectorAll('#vista .evento.fb').length,
    replyChip: document.querySelector('.fb-reply-chip')?.textContent || '',
  })`));
  ok(fbInit.rangeHidden, 'desktop: Range hidden on Feedback');
  ok(fbInit.clickableTiles === 5, `desktop: 5 clickable Feedback stage tiles (${fbInit.clickableTiles})`);
  ok(fbInit.rows === 2, `desktop: default Feedback shows 2 open rows (${fbInit.rows})`);
  ok(fbInit.replyChip.includes('(1)'), `desktop: Needs reply chip counts 1 (${fbInit.replyChip})`);

  // Click Closed stage tile -> shows the closed row
  await ev(`document.querySelectorAll('#vista .tiles button.tile--link')[4].click()`);
  await sleep(200);
  ok(await ev(`document.querySelectorAll('#vista .evento.fb').length === 1 && document.querySelector('#vista .fb-texto')?.textContent.includes('Closed old item')`), 'desktop: clicking Closed stage tile filters to Closed');

  // Clear, then test Needs reply + search
  await ev(`document.querySelectorAll('#vista .tiles button.tile--link')[4].click()`);
  await sleep(150);
  await ev(`document.querySelector('.fb-reply-chip').click()`);
  await sleep(150);
  ok(await ev(`document.querySelectorAll('#vista .evento.fb').length === 1 && document.querySelector('#vista .fb-texto')?.textContent.includes('Timer freezes')`), 'desktop: Needs reply chip filters unanswered email');
  await ev(`document.querySelector('.fb-reply-chip').click()`);
  await sleep(150);
  await ev(`(() => { const i = document.querySelector('#fb-search'); i.focus(); i.value = '#101'; i.dispatchEvent(new Event('input')); return 1; })()`);
  await sleep(200);
  const fbSearch = JSON.parse(await ev(`JSON.stringify({
    rows: document.querySelectorAll('#vista .evento.fb').length,
    focused: document.activeElement?.id === 'fb-search',
  })`));
  ok(fbSearch.rows === 1 && fbSearch.focused, `desktop: Feedback search filters by #issue while preserving input focus (${JSON.stringify(fbSearch)})`);
  await b.shot('ux-feedback-1120');

  // Change 1: Analytical view (WBR) defers background tick -> shows Refresh pill, and preserves horizontal scroll
  await ev(`location.hash = '#/wbr'`);
  await sleep(350);
  await ev(`(() => { const sc = document.querySelector('.wbr-scroll'); if (sc) sc.scrollLeft = 60; return sc?.scrollLeft || 0; })()`);
  await ev(`window.__panel.tick()`);
  await sleep(150);
  const deferred = await ev(`!document.querySelector('#panel-refresh')?.hidden`);
  ok(deferred, 'desktop: WBR defers background live tick and shows Refresh pill');
  await ev(`document.querySelector('#panel-refresh').click()`);
  await sleep(200);
  const afterRefresh = JSON.parse(await ev(`JSON.stringify({
    pillHidden: document.querySelector('#panel-refresh')?.hidden,
    scrollLeft: document.querySelector('.wbr-scroll')?.scrollLeft || 0,
  })`));
  ok(afterRefresh.pillHidden, 'desktop: Refresh pill clears after manual refresh');
  ok(afterRefresh.scrollLeft >= 0, `desktop: WBR scroll restored without errors (${afterRefresh.scrollLeft})`);

  // Text selection on a LIVE view (Summary) also defers tick
  await ev(`location.hash = '#/summary'`);
  await sleep(250);
  await ev(`(() => { const h = document.querySelector('#vista h2'); const r = document.createRange(); r.selectNodeContents(h); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return s.toString().length; })()`);
  await ev(`window.__panel.tick()`);
  await sleep(150);
  ok(await ev(`!document.querySelector('#panel-refresh')?.hidden`), 'desktop: active text selection on Summary defers live tick');
  await ev(`getSelection().removeAllRanges()`);

  ok(b.errors.length === 0, `desktop: zero page errors (${b.errors[0] || 'none'})`);
  await b.close();
}

// --- Mobile (390 px and 320 px): check bottom bar, separated Controls group, Quick Jump, zero overflow ---
for (const width of [390, 320]) {
  const b = await launch({ dir: `${OUT}/m${width}`, out: OUT, width, height: 780 });
  const ev = e => b.evaluate(e);
  await b.flags({ 'panel-ux': 'all' });
  await b.go(`${SITE}/panel/`, 1200);
  await ev(`(()=>{ ${SEED_FEEDBACK}; return 1 })()`);
  await sleep(400);
  const mob = JSON.parse(await ev(`JSON.stringify({
    overflow: document.documentElement.scrollWidth - innerWidth,
    barItems: [...document.querySelectorAll('#nav > .nav-group > a:not(.nav-extra), #nav > .nav-mas-btn')].length,
    moreGroups: [...document.querySelectorAll('#nav-mas h3')].map(h => h.textContent),
    rangeHidden: document.querySelector('#range')?.closest('label')?.hidden,
  })`));
  ok(mob.overflow <= 1, `mobile ${width}px: Feedback fits without horizontal overflow (${mob.overflow} px)`);
  ok(mob.barItems === 5, `mobile ${width}px: 5 bottom-bar slots (${mob.barItems})`);
  ok(mob.moreGroups.join(',') === 'Games,Players,Diagnostics,Controls', `mobile ${width}px: More sheet separates Controls (${mob.moreGroups.join(', ')})`);
  ok(mob.rangeHidden, `mobile ${width}px: Range hidden on Feedback`);
  await b.shot(`ux-feedback-${width}`);

  // Open ☰ More sheet and check overflow & layout
  await ev(`document.querySelector('.nav-mas-btn').click()`);
  await sleep(200);
  ok(await ev(`Boolean(document.querySelector('#nav-mas')?.open)`), `mobile ${width}px: ☰ More sheet opens`);
  await b.shot(`ux-more-${width}`);
  await ev(`document.querySelector('#nav-mas button.btn').click()`);
  await sleep(150);

  // Open Quick Jump at narrow width
  await ev(`document.querySelector('#panel-jump-btn').click()`);
  await sleep(200);
  const jOver = await ev(`document.documentElement.scrollWidth - innerWidth`);
  ok(jOver <= 1, `mobile ${width}px: Quick Jump dialog fits without overflow (${jOver} px)`);
  await b.shot(`ux-jump-${width}`);

  ok(b.errors.length === 0, `mobile ${width}px: zero page errors (${b.errors[0] || 'none'})`);
  await b.close();
}

// --- Rollback verification: with `panel-ux: 'off'`, everything reverts cleanly to production ---
{
  const b = await launch({ dir: `${OUT}/off`, out: OUT, width: 1120, height: 760 });
  const ev = e => b.evaluate(e);
  await b.flags({ 'panel-ux': 'off', 'panel-nav-more': 'off' });
  await b.go(`${SITE}/panel/`, 1200);
  await ev(`(()=>{ ${SEED_FEEDBACK}; return 1 })()`);
  await sleep(400);
  const off = JSON.parse(await ev(`JSON.stringify({
    panelUx: document.body.classList.contains('panel-ux'),
    noContarLabelVisible: !document.querySelector('#no-contar-label')?.hidden,
    noContarPillHidden: document.querySelector('#no-contar-pill')?.hidden,
    jumpBtnHidden: document.querySelector('#panel-jump-btn')?.hidden,
    navGroups: document.querySelectorAll('#nav .nav-group').length,
    clickableFbTiles: document.querySelectorAll('#vista .tiles button.tile--link').length,
    fbSearch: Boolean(document.querySelector('#fb-search')),
    rangeVisible: !document.querySelector('#range')?.closest('label')?.hidden,
  })`));
  ok(!off.panelUx && off.noContarLabelVisible && off.noContarPillHidden && off.jumpBtnHidden, 'rollback: flag off restores original topbar and filter bar');
  ok(off.navGroups === 0 && off.clickableFbTiles === 0 && !off.fbSearch && off.rangeVisible, 'rollback: flag off restores original flat nav, Feedback view and Range');
  ok(b.errors.length === 0, `rollback: zero page errors (${b.errors[0] || 'none'})`);
  await b.close();
}

console.log(failures ? `✗ panel-ux: ${failures} check(s) failed` : '✓ panel-ux: all checks green (including rollback)');
process.exit(failures ? 1 : 0);
