// ===== Opener practice: target shapes, queue checks and build plans =====
// rows: the finished shape, top row first. Each letter is one piece; lower case is the same piece from the second bag.
// goals: spins to land once the shape is built. bags: how many 7-bags the queue holds. extra: pieces dealt after the bags.
const OPENERS = [
 { id:'tki', name:'TKI', short:'First-bag TSD', bags:1, goals:[{ piece:'T', lines:2 }], fallback:'IOLSZJT',
   rows:['.......J..','L..ZZ.SJJJ','L...ZZSSOO','LL.IIIISOO'],
   what:'Six pieces from the first bag build a T-Spin Double slot, and the T finishes it. This is the Fonzie variation, where the J rests on top of the S and the O.',
   next:'The T-Spin Double clears the bottom two rows and leaves a low, tidy stack to keep building on.',
   tips:['The I lies flat on the floor and drops straight down from where it spawns.','The Z is the roof of the slot. It has to rest on the I, so the I goes down first.','If the T arrives early, hold it and keep building.'] },
 { id:'dt', name:'DT Cannon', short:'Double + Triple', bags:2, extra:['T'], goals:[{ piece:'T', lines:2 }, { piece:'T', lines:3 }], fallback:'JIZOLSTSJOITLZT',
   rows:['..ll....ss','...lzz.ssi','jj.lTzzooi','j..TTTIooi','j...SSIZZi','OO.SSLIJZZ','OO.LLLIJJJ'],
   what:'Two bags build one tall slot that takes two T-spins in a row: a Double first, then a Triple through the same column.',
   next:'The first bag makes the base, with its T lying flat on top as the roof. The second bag builds the walls. The second T lands the Double, and the T after that lands the Triple.',
   tips:['The first T lies flat on top of the S, so the S has to be down before it. If the T arrives early, hold it.','In the second bag the T does the spin, so hold it until the six other pieces are down.','One column stays empty all the way up. Both spins go through it.'] },
 { id:'pco', name:'Perfect Clear Opener', short:'Clear the board', bags:1, goals:[], fallback:'ZTSIJOL',
   rows:['LLL.....SS','LOO....SST','JOO...ZZTT','JJJ....ZZT'],
   what:'Six pieces from the first bag leave a gap in the middle that the next four pieces can fill exactly, which empties the whole board.',
   next:'The I is not part of the shape. Keep it in hold: with it there, the next bag fills the gap for a perfect clear most of the time.',
   tips:['Hold the I as soon as it arrives.','The three-wide box needs the J first, then the O, then the L on top.','On the other side the Z goes down before the S.'] }
];
const opKey = cells => cells.map(c => c[0] + ':' + c[1]).sort().join('|');
function opPrepare(def, mirror) {
  const k = mirror ? 'pm' : 'p0'; if (def[k]) return def[k];
  const by = new Map(), top = H - def.rows.length, mp = p => mirror ? MIRROR[p] : p;
  def.rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    if (!by.has(ch)) by.set(ch, []);
    by.get(ch).push([mirror ? W - 1 - x : x, top + y]);
  }));
  const targets = [...by].map(([ch, cells]) => ({ p: mp(ch.toUpperCase()), cells, key: opKey(cells) }));
  return def[k] = { def, mirror, targets, full: 2 ** targets.length - 1, goals: (def.goals || []).map(g => ({ ...g, piece: mp(g.piece) })), reach: new Map() };
}
// Can target i be placed on board b right now? The board is fixed by which targets are down, so results are cached by mask.
function opReach(o, b, mask, i) {
  const k = mask + ':' + i; if (o.reach.has(k)) return o.reach.get(k);
  const t = o.targets[i]; let hit = null;
  const own = new Set(t.cells.map(c => c[0] + ':' + c[1]));
  const free = t.cells.every(([x, y]) => !b[y][x]);
  const held = t.cells.some(([x, y]) => y + 1 >= H || (b[y + 1][x] && !own.has(x + ':' + (y + 1))));
  if (free && held) for (const pl of placements(b, t.p)) if (opKey(cellsOf(pl.final)) === t.key) { hit = pl; break; }
  o.reach.set(k, hit); return hit;
}
// Search for an order of placements and holds that finishes the opener from state s.
// s: { board, mask, gi, cur, hold, rest, canHold }. Returns a list of steps, or null when there is no way to finish.
function opPlan(o, s) {
  const memo = new Map();
  const go = (b, mask, gi, cur, hold, ri, canHold) => {
    if (mask === o.full && gi >= o.goals.length) return [];
    if (!cur) return null;
    const key = [mask, gi, cur, hold || '', ri, canHold ? 1 : 0].join('|');
    if (memo.has(key)) return memo.get(key);
    const place = (p, useHold, nHold, nRi) => {
      const after = (nb, nMask, nGi) => {
        let c = s.rest[nRi], h = nHold, r = nRi + 1;
        if (c === undefined) { c = h; h = null; r = nRi; }
        return go(nb, nMask, nGi, c || null, h, r, true);
      };
      if (mask !== o.full) {
        for (let i = 0; i < o.targets.length; i++) {
          if (o.targets[i].p !== p || (mask >> i & 1)) continue;
          const pl = opReach(o, b, mask, i); if (!pl) continue;
          const res = lock(b, pl.final); if (res.lines) continue;
          const rest = after(res.board, mask | (1 << i), gi);
          if (rest) return [{ p, useHold, path: pl.path, final: pl.final }].concat(rest);
        }
        return null;
      }
      const g = o.goals[gi]; if (g.piece !== p) return null;
      const sol = solve(b, p, g); if (!sol) return null;
      const rest = after(sol.res.board, mask, gi + 1);
      return rest ? [{ p, useHold, path: sol.path, final: sol.final, goal: g }].concat(rest) : null;
    };
    let out = place(cur, false, hold, ri);
    if (!out && canHold) {
      if (hold) { if (hold !== cur) out = place(hold, true, cur, ri); }
      else if (s.rest[ri] !== undefined) out = place(s.rest[ri], true, cur, ri + 1);
    }
    memo.set(key, out); return out;
  };
  return go(s.board, s.mask, s.gi, s.cur, s.hold, 0, s.canHold);
}
function opStart(o, q) { return opPlan(o, { board: parseBoard([]), mask: 0, gi: 0, cur: q[0], hold: null, rest: q.slice(1), canHold: true }); }
function opShuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function opDeal(o) {
  let q = [];
  for (let i = 0; i < (o.def.bags || 1); i++) q = q.concat(opShuffle('IOTSZJL'.split('')));
  return q.concat((o.def.extra || []).map(p => o.mirror ? MIRROR[p] : p));
}
// A random queue the opener can be built from; falls back to a known good one.
function opQueue(o, tries = 300) {
  for (let n = 0; n < tries; n++) { const q = opDeal(o); if (opStart(o, q)) return q; }
  return [...o.def.fallback].map(p => o.mirror ? MIRROR[p] : p);
}
if (typeof module !== 'undefined') Object.assign(module.exports, { OPENERS, opPrepare, opPlan, opStart, opDeal, opQueue });
