// ===== Setup coach: slot spotting + placement suggestions, per spin target =====
const TARGETS = {
  T:  { pieces: ['T'], min: 2, label: 'T-spins', slotName: 'T-spin' },
  SZ: { pieces: ['S', 'Z'], min: 1, label: 'S / Z spins', slotName: 'S/Z-spin' },
  LJ: { pieces: ['L', 'J'], min: 1, label: 'L / J spins', slotName: 'L/J-spin' },
  I:  { pieces: ['I'], min: 1, label: 'I-spins', slotName: 'I-spin' }
};
function heights(b) { const h = []; for (let x = 0; x < W; x++) { let y = 0; while (y < H && !b[y][x]) y++; h.push(H - y); } return h; }
// empty cells of rows that are not reachable from above count as blocked
function rowsFill(b, rows, skipCells) {
  let filled = 0, ok = true, total = 0;
  for (const yy of rows) for (let xx = 0; xx < W; xx++) {
    if (skipCells.has(xx + ',' + yy)) continue;
    total++;
    if (b[yy][xx]) { filled++; continue; }
    for (let k = 0; k < yy; k++) if (b[k][xx]) { ok = false; break; }
  }
  return ok ? filled / total : -1;
}
function findSlotsT(b) {
  const out = { closed: [], open: [], proto: null };
  for (const r of [2, 1, 3]) for (let x = -1; x < 9; x++) for (let y = 0; y < H - 1; y++) {
    if (!fits(b, 'T', r, x, y) || fits(b, 'T', r, x, y + 1)) continue;
    const pc = { p: 'T', r, x, y, lastRot: true, kick: -1 };
    const c = tCorners(b, pc);
    if (r === 2) {
      const bottom = c.list.filter(k => k.front && k.f).length, topf = c.n - bottom;
      if (bottom < 2) continue;
      const res = lock(b, pc);
      if (res.lines < 2) {
        if (y + 2 >= H) continue;
        const f = rowsFill(b, [y + 1, y + 2], new Set(cellsOf(pc).map(q => q.join(','))));
        if (f >= 0) { const v = f ** 2 * 230 + (topf ? 70 : 0); if (!out.proto || v > out.proto.v) out.proto = { pc, v }; }
        continue;
      }
      (topf >= 1 ? out.closed : out.open).push({ pc, lines: res.lines });
    } else if (c.n >= 3) {
      const res = lock(b, pc); if (res.lines === 3) out.closed.push({ pc, lines: 3 });
    }
  }
  return out;
}
// Generic all-spin slots: a resting spot where the piece sits snugly, rows nearly full, and roofed
function findSlotsGen(b, tg) {
  const out = { closed: [], open: [], proto: null };
  for (const p of tg.pieces) for (let r = 0; r < 4; r++) for (let x = -2; x < 10; x++) for (let y = 1; y < H; y++) {
    if (!fits(b, p, r, x, y) || fits(b, p, r, x, y + 1)) continue;
    const pc = { p, r, x, y, lastRot: false, kick: -1 };
    const cells = cellsOf(pc), set = new Set(cells.map(q => q.join(',')));
    const rows = [...new Set(cells.map(q => q[1]))];
    if (rows.length < tg.min) continue;
    let snug = true;
    for (const [cx, cy] of cells) if (cy + 1 < H && !set.has(cx + ',' + (cy + 1)) && !b[cy + 1][cx]) { snug = false; break; }
    if (!snug) continue;
    const upB = !fits(b, p, r, x, y - 1), lB = !fits(b, p, r, x - 1, y), rB = !fits(b, p, r, x + 1, y);
    const res = lock(b, pc);
    if (upB && lB && rB && res.lines >= tg.min) { out.closed.push({ pc, lines: res.lines }); continue; }
    if (res.lines) continue;
    const f = rowsFill(b, rows, set);
    if (f < 0) continue;
    const v = f ** 2 * 210 + (upB ? 90 : 0) + (lB && rB ? 25 : 0);
    if (!out.proto || v > out.proto.v) out.proto = { pc, v };
  }
  return out;
}
function findSlots(b, tk = 'T') { return tk === 'T' ? findSlotsT(b) : findSlotsGen(b, TARGETS[tk]); }
const verifyCache = new Map();
function verifiedSlot(b, slots) {
  for (const s of slots.closed.sort((a, c) => c.lines - a.lines)) {
    const k = b.map(r => r.map(c => c ? 1 : 0).join('')).join('') + s.pc.p + s.lines;
    let v = verifyCache.get(k);
    if (v === undefined) { const sol = solve(b, s.pc.p, { piece: s.pc.p, lines: s.lines }, { allow180: true }); v = sol ? sol.final : null; if (verifyCache.size > 3000) verifyCache.clear(); verifyCache.set(k, v); }
    if (v) return { pc: v, lines: s.lines, name: `${v.p}-Spin ${['', 'Single', 'Double', 'Triple'][s.lines]}` };
  }
  return null;
}
function evalBoard(b, deep, tk = 'T') {
  const h = heights(b), slots = findSlots(b, tk);
  const slot = deep ? verifiedSlot(b, slots) : (slots.closed[0] || null);
  const open = slots.open[0] || null;
  const skip = new Set();
  for (const s of [slot, open]) if (s) for (const [x, y] of cellsOf(s.pc)) skip.add(x + ',' + y);
  let holes = 0;
  for (let x = 0; x < W; x++) { let seen = false; for (let y = 0; y < H; y++) { if (b[y][x]) seen = true; else if (seen && !skip.has(x + ',' + y)) holes++; } }
  let bump = 0; for (let x = 0; x < W - 1; x++) bump += Math.abs(h[x] - h[x + 1]);
  const maxH = Math.max(...h), agg = h.reduce((a, c) => a + c, 0);
  let sc = -42 * holes - 3 * bump - 0.8 * agg - 30 * Math.max(0, maxH - 9) - 12 * Math.max(0, maxH - 12) ** 2;
  if (slot) sc += 300 + 120 * slot.lines;
  else if (open) sc += 160;
  else if (slots.proto) sc += slots.proto.v;
  return { sc, slot, open, proto: slots.proto, holes };
}
function placementTerms(res, p, tk = 'T') {
  const tg = TARGETS[tk];
  if (!tg.pieces.includes(p)) return res.lines ? -30 * res.lines : 0;
  if (res.spin && !res.mini && res.lines >= tg.min) return 900 * res.lines;
  return tg.pieces.length > 1 ? -150 : -260;
}
function candidates(b, p, tk = 'T') {
  const list = placements(b, p).map(c => ({ ...c, res: lock(b, c.final) }));
  const tg = TARGETS[tk];
  if (tg.pieces.includes(p)) for (const lines of [3, 2, 1]) {
    if (lines < tg.min) break;
    const s = solve(b, p, { piece: p, lines }, { allow180: true });
    if (s) { list.push({ path: s.path, final: s.final, res: s.res }); break; }
  }
  return list;
}
function suggest(b, cur, hold, queue, canHold = true, tk = 'T') {
  const opts = [{ p: cur, useHold: false, next: queue[0] }];
  if (canHold && hold && hold !== cur) opts.push({ p: hold, useHold: true, next: queue[0] });
  if (canHold && !hold && queue[0] && queue[0] !== cur) opts.push({ p: queue[0], useHold: true, next: queue[1] });
  const all = [];
  for (const o of opts) for (const c of candidates(b, o.p, tk)) {
    const ev = evalBoard(c.res.board, true, tk);
    all.push({ ...c, o, ev, base: ev.sc + placementTerms(c.res, o.p, tk) + (o.useHold ? -8 : 0) });
  }
  all.sort((a, c) => c.base - a.base);
  const top = all.slice(0, 5);
  for (const c of top) {
    let best2 = -1e9;
    if (c.o.next) for (const d of candidates(c.res.board, c.o.next, tk)) {
      const v = evalBoard(d.res.board, false, tk).sc + placementTerms(d.res, c.o.next, tk);
      if (v > best2) best2 = v;
    }
    c.score = best2 > -1e9 ? 0.5 * c.base + 0.5 * Math.max(best2, c.base - 60) : c.base;
  }
  top.sort((a, c) => c.score - a.score);
  const pick = top[0]; if (!pick) return null;
  const r = reasonFor(b, pick, tk, cur);
  pick.reason = r[0].toUpperCase() + r.slice(1);
  return pick;
}
function reasonFor(b, c, tk, cur) {
  const tg = TARGETS[tk], p = c.o.p, before = evalBoard(b, true, tk), r = c.res;
  const hold = c.o.useHold ? `hold the ${cur} first, then ` : '';
  const isTarget = tg.pieces.includes(p);
  const roofHint = tk === 'T' ? 'An L, J, S or Z lying flat on the higher side can make one.' : 'Any piece that rests on the stack with one cell sticking out over the gap will do.';
  if (isTarget && r.spin && !r.mini && r.lines >= tg.min) return `${hold}spin it: there is a ready ${resultName(r)} here. Rotate in last, then hard drop.`;
  if (isTarget) return c.o.useHold ? (tg.pieces.includes(cur) ? `swap with hold: the ${cur} waits in hold for a slot, and the ${p} goes here, flat, where it keeps the stack clean.` : `hold the ${cur} and place the ${p} here. No slot is ready for it, so it goes where it does the least harm.`) : `no ${tg.slotName} slot is ready, so this ${p} goes where it keeps the stack cleanest. Next time, try holding it until a slot is built.`;
  if (c.ev.slot && !before.slot) return `${hold}place the ${p} here. It finishes a slot: the next ${c.ev.slot.pc.p} can rotate in for a ${c.ev.slot.name}.`;
  if (c.ev.slot) return `${hold}place the ${p} here. It keeps your ${c.ev.slot.name} slot open and does not cover it. Wait for the ${c.ev.slot.pc.p}.`;
  if (tk === 'T' && c.ev.open && !before.open) return `${hold}place the ${p} here. It shapes a three-wide gap with a hole under its middle. Next, hang a piece over one side of it to make the roof.`;
  if (tk === 'T' && c.ev.open) return `${hold}place the ${p} here. The open gap stays ready; it still needs a roof. ${roofHint}`;
  if (tk !== 'T' && c.ev.proto && c.ev.proto.v > 150 && (!before.proto || c.ev.proto.v > before.proto.v + 20)) return `${hold}place the ${p} here. It fills in around a ${tg.slotName} pocket so the rows are nearly complete. The pocket still needs a roof over it.`;
  if (c.score - c.base > 40) return `${hold}place the ${p} here. On its own it looks plain, but it lets the ${c.o.next} that follows build toward a slot.`;
  return `${hold}place the ${p} here. It keeps the stack flat with no buried holes, which leaves room to carve a slot later.`;
}
