// Canica (lab): starts a run, rolls the marble, reloads and resumes it (C-6), then ends it and
// checks the result (C-19). The conformance checks run it in every language (tools/e2e/conformance.mjs).
import { output } from '../output.mjs';
import { launch, sleep } from '../cdp.mjs';

const SITE = process.env.SITE || 'http://localhost:8765';
const OUT = output();
const b = await launch({ port: 0, dir: OUT + '/p', out: OUT });
let failures = 0;
const ok = (cond, msg) => { console.log((cond ? '✓ ' : '✗ ') + msg); if (!cond) failures++; };
const URL = SITE + '/labs/marble/?seed=7';

await b.go(URL); await b.evaluate('localStorage.clear(); 1'); await b.go(URL);
await b.shot('cover');
// One tap, one run (C-14, D-576): a double tap starts it once
await b.evaluate("const p = document.getElementById('btn-play'); p.click(); p.click(); 1"); await sleep(1200);
ok(await b.active() === 'screen-play', 'the run starts');
ok(await b.evaluate("__marble.S.stageIdx === 0 && __marble.S.lives === 3"), 'stage 1 of 5, three lives');
const x0 = await b.evaluate('__marble.S.x + "," + __marble.S.y');
await b.evaluate("__marble.keys.add('ArrowUp'); __marble.keys.add('ArrowRight'); 1"); await sleep(1500);
await b.evaluate("__marble.keys.clear(); 1");
ok(await b.evaluate('__marble.S.x + "," + __marble.S.y') !== x0, 'the keys roll the marble');
await b.shot('play');
// The whole screen (as Derrape's): the stage covers the window, no banner over the course at the start
ok(await b.evaluate("(() => { const r = document.querySelector('.cm-stage').getBoundingClientRect(); return r.top === 0 && r.left === 0 && r.width === innerWidth && r.height === innerHeight; })()"), 'the run fills the whole screen');
ok(await b.evaluate("document.getElementById('toast').textContent === '' || !/\\|/.test(document.getElementById('toast').textContent)"), 'no world banner at the start');
// ⏸ then ‹ Volver: back to the cover, the run kept to resume
await b.evaluate("document.getElementById('pause').click(); 1"); await sleep(300);
await b.shot('pause');
ok(await b.evaluate("!document.getElementById('cLeave').hidden"), 'the pause card leads out');
await b.evaluate("document.getElementById('cLeave').click(); 1"); await sleep(400);
ok(await b.active() === 'screen-intro', '‹ Volver goes to the cover');

// Memory (C-6): a reload offers to go on at the start of the same stage
await b.go(URL); await sleep(500);
ok(await b.evaluate("!!document.getElementById('btn-resume')"), 'a reload offers to continue');
await b.evaluate("document.getElementById('btn-resume').click(); 1"); await sleep(1200);
ok(await b.active() === 'screen-play', 'it resumes the run');

// The end: one stage cleared and the lives gone
await b.evaluate("const S = __marble.S; S.results.push({ i: S.stage.i, t: 20, par: 25, pts: 20 }); S.cleared = 1; S.falls = 3; __marble.finish(false, 'lives'); 1");
await sleep(2000);
ok(await b.active() === 'screen-result', 'it reaches the result');
ok(/^11 /.test(await b.evaluate("document.getElementById('result-score').textContent")), 'the score: 20 − 3 × 3 = 11');
ok(await b.evaluate("!!document.querySelector('#fin-salidas a[href$=\"labs/\"]')"), 'the result goes back to the lab (C-19)');
await b.shot('result');
ok(!b.errors.length, 'no console errors' + (b.errors.length ? ': ' + b.errors[0].slice(0, 160) : ''));
b.close();
process.exit(failures ? 1 : 0);
