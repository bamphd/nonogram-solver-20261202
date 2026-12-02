// Nonogram solver: exact bitset line solver + dirty-line propagation + probing + DFS.
// Deterministic: search is budgeted by line-solve calls (work), never by the clock.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UNK = -1, EMP = 0, FIL = 1;

// Per-line automaton with BigInt state-set masks. State (j, r): j blocks done, r = run length
// inside block j (r = 0 means "between blocks"). Transitions are O(1) bit ops per cell.
class LineAuto {
  constructor(clues) {
    const k = clues.length;
    const off = new Int32Array(k + 1);
    let S = 0;
    for (let j = 0; j < k; j++) { off[j] = S; S += clues[j] + 1; }
    off[k] = S; S += 1;
    let between = 0n, blockEnd = 0n, filDest = 0n, filSrc = 0n;
    for (let j = 0; j < k; j++) {
      between |= 1n << BigInt(off[j]);
      blockEnd |= 1n << BigInt(off[j] + clues[j]);
      for (let r = 1; r <= clues[j]; r++) filDest |= 1n << BigInt(off[j] + r);
      for (let r = 0; r < clues[j]; r++) filSrc |= 1n << BigInt(off[j] + r);
    }
    between |= 1n << BigInt(off[k]);
    this.between = between; this.blockEnd = blockEnd;
    this.filDest = filDest; this.filSrc = filSrc;
    this.start = 1n << BigInt(off[0]);
    let acc = 1n << BigInt(off[k]);
    if (k > 0) acc |= 1n << BigInt(off[k - 1] + clues[k - 1]);
    this.accept = acc;
  }
}

function empNext(a, m) { return (m & a.between) | ((m & a.blockEnd) << 1n); }
function filNext(a, m) { return (m << 1n) & a.filDest; }
function empPred(a, m) { return (m & a.between) | ((m >> 1n) & a.blockEnd); }
function filPred(a, m) { return (m >> 1n) & a.filSrc; }

// Exact line solve: forward/backward reachable state sets; a cell is forced when only one
// value appears in some complete placement. Returns forced cells (UNK = free) or null.
function solveLine(a, cells, F, B) {
  const n = cells.length;
  F[0] = a.start;
  for (let i = 0; i < n; i++) {
    const cv = cells[i];
    let m = 0n;
    if (cv !== FIL) m |= empNext(a, F[i]);
    if (cv !== EMP) m |= filNext(a, F[i]);
    F[i + 1] = m;
    if (m === 0n) return null;
  }
  if ((F[n] & a.accept) === 0n) return null;
  B[n] = a.accept;
  for (let i = n - 1; i >= 0; i--) {
    const cv = cells[i];
    let m = 0n;
    if (cv !== FIL) m |= empPred(a, B[i + 1]);
    if (cv !== EMP) m |= filPred(a, B[i + 1]);
    B[i] = m;
  }
  const out = new Int8Array(n);
  for (let i = 0; i < n; i++) {
    const cv = cells[i];
    const both = F[i] & B[i];
    const canE = cv !== FIL && (empNext(a, both) & B[i + 1]) !== 0n;
    const canF = cv !== EMP && (filNext(a, both) & B[i + 1]) !== 0n;
    if (!canE && !canF) return null;
    out[i] = canE && canF ? UNK : canF ? FIL : EMP;
  }
  return out;
}

class Solver {
  constructor(w, h, rc, cc) {
    this.w = w; this.h = h;
    this.ra = rc.map(c => new LineAuto(c));
    this.ca = cc.map(c => new LineAuto(c));
    const maxN = Math.max(w, h);
    this.F = new Array(maxN + 1).fill(0n);
    this.B = new Array(maxN + 1).fill(0n);
    this.buf = new Int8Array(maxN);
    this.work = 0;
  }
  propagate(grid, seed) {
    const { w, h } = this;
    const inQ = new Uint8Array(w + h);
    const q = [];
    const push = (id) => { if (!inQ[id]) { inQ[id] = 1; q.push(id); } };
    if (seed) for (const id of seed) push(id);
    else { for (let i = 0; i < h; i++) push(i); for (let j = 0; j < w; j++) push(h + j); }
    let head = 0;
    while (head < q.length) {
      const id = q[head++]; inQ[id] = 0;
      const isRow = id < h, idx = isRow ? id : id - h;
      const len = isRow ? w : h, buf = this.buf;
      if (isRow) { const b = idx * w; for (let i = 0; i < len; i++) buf[i] = grid[b + i]; }
      else for (let i = 0; i < len; i++) buf[i] = grid[i * w + idx];
      this.work++;
      const solved = solveLine(isRow ? this.ra[idx] : this.ca[idx], buf.subarray(0, len), this.F, this.B);
      if (solved === null) return 'contradiction';
      for (let i = 0; i < len; i++) {
        if (solved[i] === UNK) continue;
        const gi = isRow ? idx * w + i : i * w + idx;
        if (grid[gi] === UNK) { grid[gi] = solved[i]; push(isRow ? h + i : i); }
        else if (grid[gi] !== solved[i]) return 'contradiction';
      }
    }
    for (let i = 0; i < grid.length; i++) if (grid[i] === UNK) return 'stuck';
    return 'solved';
  }
  // Probing: try each unknown cell both ways on a copy; a contradiction proves the opposite.
  probe(grid, budget) {
    const { w, h } = this;
    let progress = true;
    while (progress) {
      progress = false;
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] !== UNK) continue;
        if (this.work > budget) return 'stuck';
        const r = (i / w) | 0, c = i % w;
        for (const v of [FIL, EMP]) {
          const copy = grid.slice();
          copy[i] = v;
          const st = this.propagate(copy, [r, h + c]);
          if (st === 'solved') { grid.set(copy); return 'solved'; }
          if (st === 'contradiction') {
            grid[i] = v === FIL ? EMP : FIL;
            const st2 = this.propagate(grid, [r, h + c]);
            if (st2 !== 'stuck') return st2;
            progress = true;
            break;
          }
        }
      }
    }
    return 'stuck';
  }
  pickCell(grid) {
    const { w, h } = this;
    const rowU = new Int32Array(h), colU = new Int32Array(w);
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (grid[r * w + c] === UNK) { rowU[r]++; colU[c]++; }
    let best = -1, bs = Infinity;
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
      const i = r * w + c;
      if (grid[i] !== UNK) continue;
      const s = rowU[r] + colU[c];
      if (s < bs) { bs = s; best = i; }
    }
    return best;
  }
  search(grid, budget) {
    const st = this.probe(grid, budget);
    if (st === 'solved') return grid;
    if (st === 'contradiction' || this.work > budget) return null;
    const best = this.pickCell(grid);
    if (best < 0) return grid;
    const { w, h } = this;
    const br = (best / w) | 0, bc = best % w;
    for (const v of [FIL, EMP]) {
      const copy = grid.slice();
      copy[best] = v;
      const stc = this.propagate(copy, [br, h + bc]);
      if (stc === 'solved') return copy;
      if (stc === 'stuck') {
        const r2 = this.search(copy, budget);
        if (r2) return r2;
      }
      if (this.work > budget) return null;
    }
    return null;
  }
  // budget: max line-solve calls for this instance. Always returns a grid (partial if unsolved).
  solve(budget) {
    const grid = new Int8Array(this.w * this.h).fill(UNK);
    const st = this.propagate(grid);
    if (st === 'solved') return grid;
    if (st === 'contradiction') return grid;
    const r = this.search(grid, budget);
    if (r) return r;
    const g2 = new Int8Array(this.w * this.h).fill(UNK);
    this.propagate(g2);
    return g2;
  }
}

function parse(text) {
  const lines = text.trim().split('\n');
  const [w, h] = lines[0].split(' ').map(Number);
  const clue = (l) => { const t = l.trim(); return t === '0' || t === '' ? [] : t.split(' ').map(Number); };
  const rc = [], cc = [];
  for (let i = 0; i < h; i++) rc.push(clue(lines[1 + i]));
  for (let j = 0; j < w; j++) cc.push(clue(lines[1 + h + j]));
  return { w, h, rc, cc };
}

// Tolerant IO: env vars first, then --input/--output args (both forms), else /input + /output.
function dirArg(envName, flag, fallback) {
  if (process.env[envName]) return process.env[envName];
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag && args[i + 1]) return args[i + 1];
    if (args[i].startsWith(flag + '=')) return args[i].slice(flag.length + 1);
  }
  return fallback;
}

const I = dirArg('MAKEFUN_INPUT_DIR', '--input', '/input');
const O = dirArg('MAKEFUN_OUTPUT_DIR', '--output', '/output');

// One work budget across the set, spent smallest-first so easy instances bank their points.
const GLOBAL_BUDGET = 500000;
const PER_INSTANCE_CAP = 250000;
let spent = 0;
const jobs = readdirSync(I).sort().map(id => {
  const p = parse(readFileSync(join(I, id, 'puzzle.txt'), 'utf8'));
  return { id, p, area: p.w * p.h };
}).sort((a, b) => a.area - b.area || (a.id < b.id ? -1 : 1));

for (const { id, p } of jobs) {
  const s = new Solver(p.w, p.h, p.rc, p.cc);
  const budget = Math.max(0, Math.min(PER_INSTANCE_CAP, GLOBAL_BUDGET - spent));
  const grid = s.solve(budget);
  spent += s.work;
  const rows = [];
  for (let r = 0; r < p.h; r++) {
    let row = '';
    for (let c = 0; c < p.w; c++) row += grid[r * p.w + c] === FIL ? '#' : '.';
    rows.push(row);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), rows.join('\n') + '\n');
}
