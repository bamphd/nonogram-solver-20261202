// Nonogram solver v2: belief propagation (BP) over the row/column factor graph guides an
// exact DFS (branch most-polarized cell first, favored value first) with exact line-solver
// propagation. Fallback: probing DFS (v1 strategy). Deterministic: fixed BP sweeps,
// work-budgeted search (line-solve calls), never the clock or randomness.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const UNK = -1, EMP = 0, FIL = 1;

// ---------- automaton transitions (state-index form, for BP) ----------
// State (j, r): j blocks done, r = run length inside block j (r = 0 means "between blocks").
function buildTrans(clues) {
  const k = clues.length;
  const off = new Int32Array(k + 1);
  let S = 0;
  for (let j = 0; j < k; j++) { off[j] = S; S += clues[j] + 1; }
  off[k] = S; S += 1;
  const empT = new Int32Array(S).fill(-1), filT = new Int32Array(S).fill(-1);
  for (let j = 0; j < k; j++) {
    empT[off[j]] = off[j];
    empT[off[j] + clues[j]] = off[j] + clues[j] + 1;
    for (let r = 0; r < clues[j]; r++) filT[off[j] + r] = off[j] + r + 1;
  }
  empT[off[k]] = off[k];
  const accept = new Uint8Array(S);
  accept[off[k]] = 1;
  if (k > 0) accept[off[k - 1] + clues[k - 1]] = 1;
  return { S, empT, filT, accept, start: off[0] };
}

// BP line factor: given cavity weights wF/wE per cell, compute messages to each cell
// via weighted forward-backward DP over the automaton.
function lineMessages(tr, wF, wE, F, B) {
  const n = wF.length, S = tr.S;
  let dp = F[0]; dp.fill(0); dp[tr.start] = 1;
  for (let i = 0; i < n; i++) {
    const ndp = F[i + 1]; ndp.fill(0);
    for (let s = 0; s < S; s++) {
      const v = dp[s]; if (!v) continue;
      const e = tr.empT[s]; if (e >= 0) ndp[e] += v * wE[i];
      const f = tr.filT[s]; if (f >= 0) ndp[f] += v * wF[i];
    }
    let sum = 0; for (let s = 0; s < S; s++) sum += ndp[s];
    if (sum > 0) for (let s = 0; s < S; s++) ndp[s] /= sum;
    dp = ndp;
  }
  let bd = B[n]; bd.fill(0);
  for (let s = 0; s < S; s++) if (tr.accept[s]) bd[s] = 1;
  for (let i = n - 1; i >= 0; i--) {
    const ndp = B[i]; ndp.fill(0);
    for (let s = 0; s < S; s++) {
      let v = 0;
      const e = tr.empT[s]; if (e >= 0) v += wE[i] * bd[e];
      const f = tr.filT[s]; if (f >= 0) v += wF[i] * bd[f];
      ndp[s] = v;
    }
    let sum = 0; for (let s = 0; s < S; s++) sum += ndp[s];
    if (sum > 0) for (let s = 0; s < S; s++) ndp[s] /= sum;
    bd = ndp;
  }
  const mF = new Float64Array(n), mE = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let sf = 0, se = 0;
    const Fi = F[i], Bi1 = B[i + 1];
    for (let s = 0; s < S; s++) {
      const v = Fi[s]; if (!v) continue;
      const f = tr.filT[s]; if (f >= 0) sf += v * Bi1[f];
      const e = tr.empT[s]; if (e >= 0) se += v * Bi1[e];
    }
    mF[i] = sf; mE[i] = se;
  }
  return { mF, mE };
}

// Belief propagation over the row/column factor graph: fixed number of sweeps, damping 0.5,
// density prior. Returns per-cell belief P(filled).
function runBP(w, h, rc, cc, sweeps) {
  const rowTr = rc.map(buildTrans), colTr = cc.map(buildTrans);
  const density = rc.reduce((a, c) => a + c.reduce((x, y) => x + y, 0), 0) / (w * h);
  const rowMF = new Float64Array(w * h).fill(density), rowME = new Float64Array(w * h).fill(1 - density);
  const colMF = new Float64Array(w * h).fill(density), colME = new Float64Array(w * h).fill(1 - density);
  const belief = new Float64Array(w * h).fill(density);
  const maxS = Math.max(...rowTr.map(t => t.S), ...colTr.map(t => t.S));
  const maxN = Math.max(w, h);
  const F = [], B = [];
  for (let i = 0; i <= maxN; i++) { F.push(new Float64Array(maxS)); B.push(new Float64Array(maxS)); }
  const wF = new Float64Array(maxN), wE = new Float64Array(maxN);
  const damp = 0.5;
  for (let sweep = 0; sweep < sweeps; sweep++) {
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) { const i = r * w + c; wF[c] = colMF[i]; wE[c] = colME[i]; }
      const { mF, mE } = lineMessages(rowTr[r], wF.subarray(0, w), wE.subarray(0, w), F, B);
      for (let c = 0; c < w; c++) { const i = r * w + c; rowMF[i] = mF[c]; rowME[i] = mE[c]; }
    }
    for (let c = 0; c < w; c++) {
      for (let r = 0; r < h; r++) { const i = r * w + c; wF[r] = rowMF[i]; wE[r] = rowME[i]; }
      const { mF, mE } = lineMessages(colTr[c], wF.subarray(0, h), wE.subarray(0, h), F, B);
      for (let r = 0; r < h; r++) { const i = r * w + c; colMF[i] = mF[r]; colME[i] = mE[r]; }
    }
    for (let i = 0; i < w * h; i++) {
      const bf = rowMF[i] * colMF[i], be = rowME[i] * colME[i];
      const nb = bf + be > 0 ? bf / (bf + be) : 0.5;
      belief[i] = (1 - damp) * belief[i] + damp * nb;
    }
  }
  return belief;
}

// ---------- exact line solver (Uint32 word masks) ----------
// State-set masks as Uint32 words: two-word scalar fast path (S <= 64), generic W-word fallback.
class LA2 {
  constructor(clues) {
    const k = clues.length;
    const off = new Int32Array(k + 1);
    let S = 0;
    for (let j = 0; j < k; j++) { off[j] = S; S += clues[j] + 1; }
    off[k] = S; S += 1;
    this.S = S; this.W = (S + 31) >> 5;
    const W = this.W;
    const mk = () => new Uint32Array(W);
    this.between = mk(); this.blockEnd = mk(); this.filDest = mk(); this.filSrc = mk(); this.start = mk(); this.accept = mk();
    const set = (arr, i) => { arr[i >> 5] |= (1 << (i & 31)); };
    for (let j = 0; j < k; j++) {
      set(this.between, off[j]); set(this.blockEnd, off[j] + clues[j]);
      for (let r = 1; r <= clues[j]; r++) set(this.filDest, off[j] + r);
      for (let r = 0; r < clues[j]; r++) set(this.filSrc, off[j] + r);
    }
    set(this.between, off[k]); set(this.start, off[0]); set(this.accept, off[k]);
    if (k > 0) set(this.accept, off[k - 1] + clues[k - 1]);
  }
}

class LS {
  constructor(maxN, maxW) {
    this.F = []; this.B = [];
    for (let i = 0; i <= maxN; i++) { this.F.push(new Uint32Array(maxW)); this.B.push(new Uint32Array(maxW)); }
    this.t1 = new Uint32Array(maxW); this.t2 = new Uint32Array(maxW); this.t3 = new Uint32Array(maxW);
    this.Flo = new Uint32Array(maxN + 1); this.Fhi = new Uint32Array(maxN + 1);
    this.Blo = new Uint32Array(maxN + 1); this.Bhi = new Uint32Array(maxN + 1);
  }
  solve(a, cells) { return a.W === 2 ? this.solve2(a, cells) : this.solveG(a, cells); }
  solve2(a, cells) {
    const n = cells.length, Flo = this.Flo, Fhi = this.Fhi, Blo = this.Blo, Bhi = this.Bhi;
    const bLo = a.between[0], bHi = a.between[1], eLo = a.blockEnd[0], eHi = a.blockEnd[1];
    const dLo = a.filDest[0], dHi = a.filDest[1], sLo = a.filSrc[0], sHi = a.filSrc[1];
    Flo[0] = a.start[0]; Fhi[0] = a.start[1];
    for (let i = 0; i < n; i++) {
      const cv = cells[i]; let lo = 0, hi = 0; const plo = Flo[i], phi = Fhi[i];
      if (cv !== FIL) { lo |= (plo & bLo); hi |= (phi & bHi); const tlo = (plo & eLo), thi = (phi & eHi); lo |= ((tlo << 1) >>> 0); hi |= (((thi << 1) | (tlo >>> 31)) >>> 0); }
      if (cv !== EMP) { lo |= (((plo << 1) >>> 0) & dLo); hi |= ((((phi << 1) | (plo >>> 31)) >>> 0) & dHi); }
      Flo[i + 1] = lo; Fhi[i + 1] = hi; if (lo === 0 && hi === 0) return null;
    }
    if (((Flo[n] & a.accept[0]) | (Fhi[n] & a.accept[1])) === 0) return null;
    Blo[n] = a.accept[0]; Bhi[n] = a.accept[1];
    for (let i = n - 1; i >= 0; i--) {
      const cv = cells[i]; let lo = 0, hi = 0; const plo = Blo[i + 1], phi = Bhi[i + 1];
      if (cv !== FIL) { lo |= (plo & bLo); hi |= (phi & bHi); lo |= (((plo >>> 1) | ((phi & 1) << 31)) >>> 0) & eLo; hi |= ((phi >>> 1) >>> 0) & eHi; }
      if (cv !== EMP) { lo |= (((plo >>> 1) | ((phi & 1) << 31)) >>> 0) & sLo; hi |= ((phi >>> 1) >>> 0) & sHi; }
      Blo[i] = lo; Bhi[i] = hi;
    }
    const out = new Int8Array(n);
    for (let i = 0; i < n; i++) {
      const cv = cells[i];
      const blo = (Flo[i] & Blo[i]), bhi = (Fhi[i] & Bhi[i]);
      let canE = false, canF = false;
      if (cv !== FIL) { let lo = (blo & bLo), hi = (bhi & bHi); const tlo = (blo & eLo), thi = (bhi & eHi); lo |= ((tlo << 1) >>> 0); hi |= (((thi << 1) | (tlo >>> 31)) >>> 0); canE = ((lo & Blo[i + 1]) | (hi & Bhi[i + 1])) !== 0; }
      if (cv !== EMP) { const lo = (((blo << 1) >>> 0) & dLo), hi = ((((bhi << 1) | (blo >>> 31)) >>> 0) & dHi); canF = ((lo & Blo[i + 1]) | (hi & Bhi[i + 1])) !== 0; }
      if (!canE && !canF) return null;
      out[i] = canE && canF ? UNK : canF ? FIL : EMP;
    }
    return out;
  }
  solveG(a, cells) {
    const n = cells.length, W = a.W, F = this.F, B = this.B, t1 = this.t1, t2 = this.t2, t3 = this.t3;
    F[0].set(a.start);
    for (let i = 0; i < n; i++) {
      const cv = cells[i], out = F[i + 1]; out.fill(0);
      if (cv !== FIL) {
        for (let j = 0; j < W; j++) out[j] |= (F[i][j] & a.between[j]);
        for (let j = 0; j < W; j++) t1[j] = (F[i][j] & a.blockEnd[j]);
        let carry = 0; for (let j = 0; j < W; j++) { const v = t1[j]; t2[j] = ((v << 1) | carry) >>> 0; carry = v >>> 31; }
        for (let j = 0; j < W; j++) out[j] |= t2[j];
      }
      if (cv !== EMP) {
        let carry = 0; for (let j = 0; j < W; j++) { const v = F[i][j]; t1[j] = ((v << 1) | carry) >>> 0; carry = v >>> 31; }
        for (let j = 0; j < W; j++) out[j] |= (t1[j] & a.filDest[j]);
      }
      let z = true; for (let j = 0; j < W; j++) if (out[j]) { z = false; break; } if (z) return null;
    }
    let ok = false; for (let j = 0; j < W; j++) if (F[n][j] & a.accept[j]) { ok = true; break; } if (!ok) return null;
    B[n].set(a.accept);
    for (let i = n - 1; i >= 0; i--) {
      const cv = cells[i], out = B[i]; out.fill(0);
      if (cv !== FIL) {
        for (let j = 0; j < W; j++) out[j] |= (B[i + 1][j] & a.between[j]);
        let carry = 0; for (let j = W - 1; j >= 0; j--) { const v = B[i + 1][j]; t1[j] = ((v >>> 1) | carry) >>> 0; carry = (v & 1) << 31; }
        for (let j = 0; j < W; j++) out[j] |= (t1[j] & a.blockEnd[j]);
      }
      if (cv !== EMP) {
        let carry = 0; for (let j = W - 1; j >= 0; j--) { const v = B[i + 1][j]; t1[j] = ((v >>> 1) | carry) >>> 0; carry = (v & 1) << 31; }
        for (let j = 0; j < W; j++) out[j] |= (t1[j] & a.filSrc[j]);
      }
    }
    const out = new Int8Array(n);
    for (let i = 0; i < n; i++) {
      const cv = cells[i];
      for (let j = 0; j < W; j++) t1[j] = (F[i][j] & B[i][j]);
      let canE = false, canF = false;
      if (cv !== FIL) {
        for (let j = 0; j < W; j++) t2[j] = (t1[j] & a.between[j]);
        for (let j = 0; j < W; j++) t3[j] = (t1[j] & a.blockEnd[j]);
        let carry = 0; for (let j = 0; j < W; j++) { const v = t3[j]; t3[j] = ((v << 1) | carry) >>> 0; carry = v >>> 31; }
        for (let j = 0; j < W; j++) t2[j] |= t3[j];
        for (let j = 0; j < W; j++) if (t2[j] & B[i + 1][j]) { canE = true; break; }
      }
      if (cv !== EMP) {
        let carry = 0; for (let j = 0; j < W; j++) { const v = t1[j]; t2[j] = ((v << 1) | carry) >>> 0; carry = v >>> 31; }
        for (let j = 0; j < W; j++) t2[j] &= (a.filDest[j]);
        for (let j = 0; j < W; j++) if (t2[j] & B[i + 1][j]) { canF = true; break; }
      }
      if (!canE && !canF) return null;
      out[i] = canE && canF ? UNK : canF ? FIL : EMP;
    }
    return out;
  }
}

// ---------- exact solver: propagation + BP-guided DFS + probing DFS fallback ----------
class Solver {
  constructor(w, h, rc, cc) {
    this.w = w; this.h = h;
    this.ra = rc.map(c => new LA2(c)); this.ca = cc.map(c => new LA2(c));
    const maxW = Math.max(...this.ra.map(a => a.W), ...this.ca.map(a => a.W));
    this.ls = new LS(Math.max(w, h), maxW);
    this.buf = new Int8Array(Math.max(w, h));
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
      const isRow = id < h, idx = isRow ? id : id - h, len = isRow ? w : h, buf = this.buf;
      if (isRow) { const b = idx * w; for (let i = 0; i < len; i++) buf[i] = grid[b + i]; }
      else for (let i = 0; i < len; i++) buf[i] = grid[i * w + idx];
      this.work++;
      const solved = this.ls.solve(isRow ? this.ra[idx] : this.ca[idx], buf.subarray(0, len));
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
  // BP-guided DFS: branch on most polarized unknown cell, favored value first.
  searchBP(grid, budget, belief) {
    if (this.work > budget) return null;
    let best = -1, bp = -1;
    for (let i = 0; i < grid.length; i++) {
      if (grid[i] !== UNK) continue;
      const pol = Math.abs(belief[i] - 0.5);
      if (pol > bp) { bp = pol; best = i; }
    }
    if (best < 0) return grid;
    const { w, h } = this;
    const br = (best / w) | 0, bc = best % w;
    const first = belief[best] >= 0.5 ? FIL : EMP;
    for (const v of [first, first === FIL ? EMP : FIL]) {
      const copy = grid.slice();
      copy[best] = v;
      const st = this.propagate(copy, [br, h + bc]);
      if (st === 'solved') return copy;
      if (st === 'stuck') { const r2 = this.searchBP(copy, budget, belief); if (r2) return r2; }
      if (this.work > budget) return null;
    }
    return null;
  }
  // Fallback: probing + DFS (v1 strategy).
  searchProbe(grid, budget) {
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
      if (stc === 'stuck') { const r2 = this.searchProbe(copy, budget); if (r2) return r2; }
      if (this.work > budget) return null;
    }
    return null;
  }
  // bpBudget/probeBudget are per-instance allowances; workCap is the absolute work ceiling
  // (global budget shared across instances) so the whole run stays inside the wall budget.
  solve(bpBudget, probeBudget, workCap, rc, cc) {
    const grid = new Int8Array(this.w * this.h).fill(UNK);
    const st = this.propagate(grid);
    if (st !== 'stuck') return grid;
    const belief = runBP(this.w, this.h, rc, cc, 40);
    const base = this.work;
    const r1 = this.searchBP(grid.slice(), Math.min(base + bpBudget, workCap), belief);
    if (r1) return r1;
    const r2 = this.searchProbe(grid, Math.min(this.work + probeBudget, workCap));
    if (r2) return r2;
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

// Work budgets (line-solve calls). BP-guided DFS solves the practice big tier in <=110k;
// per-instance allowances below are generous headroom, and the global cap bounds the worst
// case across all instances well inside the 60s wall budget.
const BP_BUDGET = 1500000;
const PROBE_BUDGET = 1500000;
const GLOBAL_BUDGET = 5000000;

const jobs = readdirSync(I).sort().map(id => {
  const p = parse(readFileSync(join(I, id, 'puzzle.txt'), 'utf8'));
  return { id, p, area: p.w * p.h };
}).sort((a, b) => a.area - b.area || (a.id < b.id ? -1 : 1));

let spent = 0;
for (const { id, p } of jobs) {
  const s = new Solver(p.w, p.h, p.rc, p.cc);
  const workCap = Math.max(0, GLOBAL_BUDGET - spent);
  const grid = s.solve(BP_BUDGET, PROBE_BUDGET, workCap, p.rc, p.cc);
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
