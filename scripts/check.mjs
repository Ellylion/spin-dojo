// Fails the build if any lesson board can't be solved or any opener can't be built, normal or mirrored
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { module: { exports: {} } }; vm.createContext(ctx);
vm.runInContext(readFileSync('src/engine.js', 'utf8'), ctx);
vm.runInContext(readFileSync('src/openers.js', 'utf8'), ctx);
const E = ctx.module.exports;
const page = readFileSync('src/app.html', 'utf8');
const src = page.slice(page.indexOf('const LESSONS = ['), page.indexOf('const STAGES = ['));
const LESSONS = vm.runInNewContext(src.replace(/^const GUIDES[\s\S]*?\};\n/m, '') + ';LESSONS');
let bad = 0;
for (const l of LESSONS) for (const m of [false, true]) {
  let b = E.parseBoard(l.rows), q = l.q, g = { ...l.g };
  if (m) { b = E.mirrorBoard(b); q = q.map(p => E.MIRROR[p]); g.piece = E.MIRROR[g.piece]; }
  const ok = !!E.solveSeq(b, q, g);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${l.name}${m ? ' (mirrored)' : ''}`);
  if (!ok) bad++;
}
// Openers: every letter must be one real piece, and the stored queue must build the shape and land its spins
const norm = cells => { const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1])); return cells.map(c => (c[0] - mx) + ':' + (c[1] - my)).sort().join(); };
for (const def of E.OPENERS) for (const m of [false, true]) {
  const o = E.opPrepare(def, m);
  const shapes = o.targets.every(t => t.cells.length === 4 && E.CELLS[t.p].some(sh => norm(sh) === norm(t.cells)));
  const plan = shapes && E.opStart(o, [...def.fallback].map(p => m ? E.MIRROR[p] : p));
  const ok = !!plan && plan.filter(s => s.goal).length === o.goals.length;
  console.log(`${ok ? 'ok  ' : 'FAIL'} opener ${def.name}${m ? ' (mirrored)' : ''}`);
  if (!ok) bad++;
}
if (bad) { console.error(`${bad} lesson board(s) or opener(s) have no solution`); process.exit(1); }
