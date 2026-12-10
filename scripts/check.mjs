// Fails the build if any lesson board can't be solved, normal or mirrored
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { module: { exports: {} } }; vm.createContext(ctx);
vm.runInContext(readFileSync('src/engine.js', 'utf8'), ctx);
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
if (bad) { console.error(`${bad} lesson board(s) have no solution`); process.exit(1); }
