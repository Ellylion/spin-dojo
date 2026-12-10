// ===== Tetris SRS engine + spin detection + solver =====
const W = 10, H = 24, SPAWN_Y = 2;
const BASE = {
  I: [[0,1],[1,1],[2,1],[3,1]], O: [[1,0],[2,0],[1,1],[2,1]], T: [[1,0],[0,1],[1,1],[2,1]],
  S: [[1,0],[2,0],[0,1],[1,1]], Z: [[0,0],[1,0],[1,1],[2,1]], J: [[0,0],[0,1],[1,1],[2,1]], L: [[2,0],[0,1],[1,1],[2,1]]
};
const BOX = { I: 4, O: 4, T: 3, S: 3, Z: 3, J: 3, L: 3 };
const CELLS = {};
for (const p in BASE) {
  CELLS[p] = [];
  let c = BASE[p];
  for (let r = 0; r < 4; r++) {
    CELLS[p].push(c);
    if (p !== 'O') c = c.map(([x, y]) => [BOX[p] - 1 - y, x]);
  }
}
// kicks in SRS notation (y up); converted on use
const K = {
  '0>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]], '1>0': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  '1>2': [[0,0],[1,0],[1,-1],[0,2],[1,2]], '2>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  '2>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]], '3>2': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  '3>0': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]], '0>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
  '0>2': [[0,0],[0,1],[1,1],[-1,1],[1,0],[-1,0]], '2>0': [[0,0],[0,-1],[-1,-1],[1,-1],[-1,0],[1,0]],
  '1>3': [[0,0],[1,0],[1,2],[1,1],[0,2],[0,1]], '3>1': [[0,0],[-1,0],[-1,2],[-1,1],[0,2],[0,1]]
};
const KI = {
  '0>1': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]], '1>0': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
  '1>2': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]], '2>1': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
  '2>3': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]], '3>2': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
  '3>0': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]], '0>3': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
  '0>2': [[0,0],[0,1]], '2>0': [[0,0],[0,-1]], '1>3': [[0,0],[1,0]], '3>1': [[0,0],[-1,0]]
};
function cellsOf(pc) { return CELLS[pc.p][pc.r].map(([x, y]) => [x + pc.x, y + pc.y]); }
function fits(b, p, r, x, y) {
  for (const [cx, cy] of CELLS[p][r]) {
    const X = cx + x, Y = cy + y;
    if (X < 0 || X >= W || Y >= H || Y < 0) return false;
    if (b[Y][X]) return false;
  }
  return true;
}
function spawn(b, p) {
  const pc = { p, r: 0, x: 3, y: SPAWN_Y, lastRot: false, kick: -1 };
  if (!fits(b, p, 0, 3, SPAWN_Y)) { pc.y = SPAWN_Y - 1; if (!fits(b, p, 0, 3, pc.y)) return null; }
  return pc;
}
function shift(b, pc, dx, dy) {
  if (!fits(b, pc.p, pc.r, pc.x + dx, pc.y + dy)) return false;
  pc.x += dx; pc.y += dy; pc.lastRot = false; return true;
}
function rotate(b, pc, d) { // d: 1 cw, -1 ccw, 2 180
  if (pc.p === 'O') return false;
  const to = (pc.r + d + 4) % 4, key = pc.r + '>' + to;
  const list = (pc.p === 'I' ? KI : K)[key];
  for (let i = 0; i < list.length; i++) {
    const nx = pc.x + list[i][0], ny = pc.y - list[i][1];
    if (fits(b, pc.p, to, nx, ny)) {
      pc.r = to; pc.x = nx; pc.y = ny; pc.lastRot = true; pc.kick = (d === 2) ? -1 : i; return true;
    }
  }
  return false;
}
function dropDist(b, pc) { let d = 0; while (fits(b, pc.p, pc.r, pc.x, pc.y + d + 1)) d++; return d; }
function filledAt(b, x, y) { return x < 0 || x >= W || y >= H || (y >= 0 && !!b[y][x]); }
// Spin classification of a piece at its resting place (before locking)
function spinInfo(b, pc) {
  if (!pc.lastRot) return { spin: false, mini: false, corners: pc.p === 'T' ? tCorners(b, pc).n : 0 };
  if (pc.p === 'T') {
    const c = tCorners(b, pc);
    if (c.n < 3) return { spin: false, mini: false, corners: c.n };
    const full = c.front === 2 || pc.kick === 4;
    return { spin: true, mini: !full, corners: c.n };
  }
  if (pc.p === 'O') return { spin: false, mini: false };
  const imm = !fits(b, pc.p, pc.r, pc.x - 1, pc.y) && !fits(b, pc.p, pc.r, pc.x + 1, pc.y) && !fits(b, pc.p, pc.r, pc.x, pc.y - 1);
  return { spin: imm, mini: false };
}
const T_FRONT = [[[0,0],[2,0]], [[2,0],[2,2]], [[0,2],[2,2]], [[0,0],[0,2]]];
function tCorners(b, pc) {
  const all = [[0,0],[2,0],[0,2],[2,2]];
  const list = all.map(([x, y]) => ({ x: pc.x + x, y: pc.y + y, f: filledAt(b, pc.x + x, pc.y + y),
    front: T_FRONT[pc.r].some(([a, c]) => a === x && c === y) }));
  return { n: list.filter(c => c.f).length, front: list.filter(c => c.f && c.front).length, list };
}
function lock(b, pc) { // returns {board, lines, spin, mini}
  const si = spinInfo(b, pc);
  const nb = b.map(r => r.slice());
  for (const [x, y] of cellsOf(pc)) nb[y][x] = pc.p;
  const keep = nb.filter(r => r.some(c => !c));
  const lines = H - keep.length;
  while (keep.length < H) keep.unshift(Array(W).fill(0));
  return { board: keep, lines, spin: si.spin, mini: si.mini, corners: si.corners, piece: pc.p };
}
function hardDrop(b, pc) {
  const d = dropDist(b, pc);
  const q = { ...pc };
  if (d > 0) { q.y += d; q.lastRot = false; }
  return q;
}
function resultName(res) {
  const n = ['', 'Single', 'Double', 'Triple', 'Quad'][res.lines] || '';
  if (res.spin) return `${res.piece}-Spin ${res.mini ? 'Mini ' : ''}${n}`.trim();
  return res.lines ? (n === 'Quad' ? 'Quad' : n) + ' (no spin)' : 'No lines, no spin';
}
function matches(res, goal) {
  return res.piece === goal.piece && res.spin && !!res.mini === !!goal.mini && res.lines === goal.lines;
}
// ===== board helpers =====
function parseBoard(rows) {
  const b = [];
  for (let i = 0; i < H - rows.length; i++) b.push(Array(W).fill(0));
  for (const s of rows) b.push([...s].map(c => c === '.' ? 0 : (c === 'X' ? 'G' : c)));
  return b;
}
function mirrorBoard(b) { return b.map(r => r.slice().reverse()); }
const MIRROR = { S: 'Z', Z: 'S', J: 'L', L: 'J', T: 'T', I: 'I', O: 'O' };
// ===== solver: BFS for the shortest input path to a goal-matching lock =====
const ACTIONS = ['L', 'R', 'DL', 'DR', 'SD', 'CW', 'CCW', '180'];
function applyAct(b, pc, a) {
  const q = { ...pc };
  let ok;
  if (a === 'L') ok = shift(b, q, -1, 0);
  else if (a === 'R') ok = shift(b, q, 1, 0);
  else if (a === 'DL') { ok = shift(b, q, -1, 0); while (shift(b, q, -1, 0)); }
  else if (a === 'DR') { ok = shift(b, q, 1, 0); while (shift(b, q, 1, 0)); }
  else if (a === 'SD') { const d = dropDist(b, q); ok = d > 0; if (ok) { q.y += d; q.lastRot = false; } }
  else ok = rotate(b, q, a === 'CW' ? 1 : a === 'CCW' ? -1 : 2);
  return ok ? q : null;
}
function solve(b, p, goal, opts = {}) {
  const start = spawn(b, p); if (!start) return null;
  const key = q => q.r + ',' + q.x + ',' + q.y + ',' + (q.lastRot ? q.kick : 'n');
  const seen = new Set([key(start)]);
  let frontier = [{ pc: start, path: [] }];
  const allow = opts.no180 ? ACTIONS.filter(a => a !== '180') : ACTIONS;
  for (let depth = 0; depth < 14 && frontier.length; depth++) {
    for (const n of frontier) {
      const f = hardDrop(b, n.pc);
      const res = lock(b, f);
      if (goal ? matches(res, goal) : opts.test(res, f)) return { path: n.path.concat('HD'), final: f, res };
    }
    const next = [];
    for (const n of frontier) for (const a of allow) {
      if (a === '180' && !opts.allow180) continue;
      const q = applyAct(b, n.pc, a); if (!q) continue;
      const k = key(q); if (seen.has(k)) continue; seen.add(k);
      next.push({ pc: q, path: n.path.concat(a) });
    }
    frontier = next;
  }
  return null;
}
// All reachable lock placements for a piece (for build lessons)
function placements(b, p) {
  const start = spawn(b, p); if (!start) return [];
  const seen = new Set(), out = new Map();
  let frontier = [{ pc: start, path: [] }];
  seen.add(start.r + ',' + start.x + ',' + start.y);
  while (frontier.length) {
    const next = [];
    for (const n of frontier) {
      const f = hardDrop(b, n.pc);
      const ck = cellsOf(f).map(c => c.join(':')).sort().join('|');
      if (!out.has(ck)) out.set(ck, { path: n.path.concat('HD'), final: f });
      for (const a of ['L', 'R', 'DL', 'DR', 'SD', 'CW', 'CCW']) {
        const q = applyAct(b, n.pc, a); if (!q) continue;
        const k = q.r + ',' + q.x + ',' + q.y; if (seen.has(k)) continue; seen.add(k);
        next.push({ pc: q, path: n.path.concat(a) });
      }
    }
    frontier = next;
  }
  return [...out.values()];
}
// Solve a multi-piece lesson: earlier pieces placed anywhere (no lines), last piece must hit goal
function solveSeq(b, queue, goal) {
  if (queue.length === 1) { const s = solve(b, queue[0], goal); return s ? [s] : null; }
  let best = null;
  for (const pl of placements(b, queue[0])) {
    const r = lock(b, pl.final); if (r.lines) continue;
    const rest = solveSeq(r.board, queue.slice(1), goal);
    if (rest) {
      const cost = pl.path.length + rest.reduce((s, x) => s + x.path.length, 0);
      if (!best || cost < best.cost) best = { cost, steps: [{ path: pl.path, final: pl.final, res: r }].concat(rest) };
    }
  }
  return best ? best.steps : null;
}
if (typeof module !== 'undefined') module.exports = { W, H, CELLS, spawn, shift, rotate, dropDist, hardDrop, lock, spinInfo, tCorners, cellsOf, fits, resultName, matches, parseBoard, mirrorBoard, MIRROR, solve, solveSeq, placements, applyAct };
