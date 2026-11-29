// The end screen of a duel round (lab flag rivals, assets/js/duel-end.js), drawn over a game's page with real
// duels from the test store: a round won, a round the rival has not played (ready), most points ahead and behind,
// a best of nine with long names, the duel won (🏆, confetti) and the duel lost (💀). At 390×844 and 320×568:
// no sideways scroll, the buttons inside the screen, «Round by round» scrolled to the round just played, the
// card's faces inside the card, and the layout measured (margins, overlaps). Prints ✗ if anything fails.
import { output } from '../output.mjs';
import { launch } from '../cdp.mjs';
import { measureMargins } from '../margins-common.mjs';
import { mkdirSync } from 'node:fs';

const OUT = output('/tmp/duels-round-end');
mkdirSync(OUT, { recursive: true });
const SITE = process.env.SITE || 'http://localhost:8765';
const ok = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) process.exitCode = 1; };

// Each case: the challenger's name, the rival's, the game, the format, both players' rounds [s, ms] (null: not
// played), the round just played by me (the challenger) and what the screen must say
const CASES = [
  { id: 'won', a: 'Javi', b: 'Beto', g: 'reinas', f: 'bo5', ra: [[92, 102000], [70, 160000], [90, 80000]], rb: [[80, 130000], [88, 91000], [78, 118000]], i: 2, kind: 'won' },
  { id: 'ready', a: 'Javi', b: 'Beto', g: 'reinas', f: 'bo5', ra: [[92, 102000], [70, 160000], [90, 80000]], rb: [[80, 130000], [88, 91000]], i: 2, kind: 'ready' },
  { id: 'ahead', a: 'Javi', b: 'Beto', g: 'stick', f: 'pts5', ra: [[3410, 132000], [2690, 118000], [4140, 185000]], rb: [[2950, 160000], [3940, 151000], [2085, 109000]], i: 2, kind: 'ahead' },
  { id: 'behind', a: 'Javi', b: 'Beto', g: 'stick', f: 'pts5', ra: [[3410, 132000], [2690, 118000], [1840, 185000]], rb: [[2950, 160000], [3940, 151000], [4385, 109000]], i: 2, kind: 'behind' },
  { id: 'long', a: 'Maximiliano', b: 'Josefina Antonia', g: 'zip', f: 'bo9', ra: [[80, 60000], [81, 61000], [82, 62000], [83, 63000], [84, 64000], [85, 65000]], rb: [[75, 70000], [90, 71000], [79, 72000], [95, 73000], [83, 74000], [84, 75000]], i: 5, kind: 'won' },
  { id: 'duel-won', a: 'Javi', b: 'Beto', g: 'reinas', f: 'bo3', ra: [[92, 102000], [88, 75000]], rb: [[80, 130000], [71, 109000]], i: 1, kind: 'duelWon' },
  { id: 'duel-lost', a: 'Javi', b: 'Beto', g: 'reinas', f: 'bo3', ra: [[60, 102000], [70, 75000]], rb: [[80, 130000], [71, 109000]], i: 1, kind: 'duelLost' },
];

for (const [width, height] of [[390, 844], [320, 568]]) {
  const b = await launch({ dir: `${OUT}/profile-${width}`, out: OUT, width, height });
  b.flags({ rivals: 'all' });
  const ev = expr => b.evaluate(expr);
  try {
    for (const c of CASES) {
      await b.go(`${SITE}/queens/`, 1500);
      await ev(`localStorage.clear(); sessionStorage.clear(); 1`);
      // Both players, the duel, and each round begun and played by its player; then the challenger signs back in
      const did = await ev(`import('/assets/js/jugador.js').then(async ({ jugador }) => {
        const J = await jugador(), c = ${JSON.stringify(c)};
        await J.crear(c.b, '2222'); const rival = J.yo(); J.salir();
        await J.crear(c.a, '1111');
        const D = await J.duelos();
        const d = await D.retar({ b: rival.jid, bn: c.b, g: c.g, f: c.f });
        const jugar = async rs => { for (const [k, r] of rs.entries()) if (r) { await D.empezar(d.id, k); await D.anotar(d.id, k, { s: r[0], ms: r[1] }); } };
        await jugar(c.ra); J.salir(); await J.entrar(c.b, '2222'); await jugar(c.rb); J.salir(); await J.entrar(c.a, '1111');
        return d.id;
      }).catch(e => 'error: ' + e)`);
      ok(!String(did).startsWith('error'), `${width} ${c.id}: the duel is set up (${String(did).slice(0, 80)})`);
      const shown = await ev(`Promise.all([import('/assets/js/jugador.js'), import('/assets/js/duel-end.js'), import('/assets/js/duels.js')]).then(async ([{ jugador }, m, duels]) => {
        const J = await jugador(), D = await J.duelos(), d = await D.leer(${JSON.stringify(did)});
        m.showRoundEnd(d, J.yo().jid, ${c.i});
        return duels.endKind(d, J.yo().jid, ${c.i}).kind;
      }).catch(e => 'error: ' + e)`);
      ok(shown === c.kind, `${width} ${c.id}: the screen says ${c.kind} (${shown})`);
      // Measured at its last frame: the animations finished at once
      await b.until(`!!document.querySelector('.de-capa.de-run .de-pie .btn')`, 5000);
      const m = JSON.parse(await ev(`JSON.stringify((() => {
        const capa = document.querySelector('.de-capa');
        capa.getAnimations({ subtree: true }).filter(a => a.effect.getComputedTiming().endTime !== Infinity).forEach(a => a.finish());
        const r = s => capa.querySelector(s)?.getBoundingClientRect();
        const btns = [...capa.querySelectorAll('.de-pie .btn')].map(x => x.getBoundingClientRect());
        const card = r('.de-card'), faces = [...capa.querySelectorAll('.de-card .dl-cara, .de-card .dl-lado b')].map(x => x.getBoundingClientRect());
        const track = capa.querySelector('.de-track'), just = capa.querySelector('.dl-paso[data-round="${c.i}"]');
        const tr = track?.getBoundingClientRect(), jr = just?.getBoundingClientRect();
        return {
          scroll: document.documentElement.scrollWidth > innerWidth,
          btnsIn: btns.every(x => x.bottom <= innerHeight + 1 && x.top >= 0 && x.height >= 44),
          facesIn: faces.every(x => x.left >= card.left - 1 && x.right <= card.right + 1),
          justIn: !track || (jr && jr.top >= tr.top - 2 && jr.bottom <= tr.bottom + 2),
          title: r('.de-titulo')?.height > 0,
          main: capa.querySelector('.de-pie .btn')?.textContent,
        };
      })())`));
      await b.shot(`${c.id}-${width}`);
      ok(!m.scroll, `${width} ${c.id}: no sideways scroll`);
      ok(m.btnsIn, `${width} ${c.id}: the buttons are inside the screen and 44 px tall`);
      ok(m.facesIn, `${width} ${c.id}: both faces and names stay inside the card`);
      ok(m.justIn, `${width} ${c.id}: the round just played is in view`);
      ok(m.title, `${width} ${c.id}: the title shows`);
      const off = JSON.parse(await ev(measureMargins)).filter(x => /\.(de|dl)-/.test(String(x)));
      ok(!off.length, `${width} ${c.id}: even margins, nothing covers the next block${off.length ? ` (${off.slice(0, 3).join('; ')})` : ''}`);
    }
  } finally { await b.close(); }
}
