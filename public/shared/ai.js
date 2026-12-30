// The computer player: a small alpha-beta search. Scores are in hundredths of a pawn, from the side to move.
import { Chess, P, N, B, R, Q, K, DIRS } from './chess.js';
export const MATE = 30000, isMate = s => Math.abs(s) > MATE - 200;
export const VALUE = [0, 100, 320, 330, 500, 950, 0];
const now = () => performance.now();

// Where each kind of piece likes to stand, middlegame and endgame, for white.
const mid = Array.from({ length: 7 }, () => new Int16Array(128)), end = Array.from({ length: 7 }, () => new Int16Array(128));
for (let s = 0; s < 120; s++) {
  if (s & 0x88) continue;
  const f = s & 7, r = s >> 4, c = 6 - (Math.abs(f - 3.5) + Math.abs(r - 3.5) - 1), cf = 3.5 - Math.abs(f - 3.5); // c: 0 corner to 6 center
  mid[P][s] = [0, 0, 3, 8, 16, 28, 45, 0][r] + (r > 1 ? [-6, -4, 2, 12][cf | 0] * (r > 2 ? 1.6 : .8) : (cf >= 3 ? -16 : cf < 2 ? 4 : 0));
  end[P][s] = [0, 0, 5, 14, 32, 62, 105, 0][r];
  mid[N][s] = c * 9 - 34 + (r === 0 ? -8 : 0) + (r === 4 || r === 5 ? 6 : 0); end[N][s] = c * 7 - 28;
  mid[B][s] = c * 4 - 12 + (r === 0 ? -14 : 0) + ((f === 1 || f === 6) && r === 1 ? 8 : 0); end[B][s] = c * 3 - 8;
  mid[R][s] = (r === 6 ? 18 : 0) + (r === 0 ? cf * 3 : -3); end[R][s] = r === 6 ? 12 : 0;
  mid[Q][s] = c * 2 - 6 + (r > 2 ? -6 : 0); end[Q][s] = c * 5 - 14;
  mid[K][s] = r === 0 ? (f === 6 ? 34 : f === 2 ? 26 : f === 1 || f === 7 ? 20 : f === 0 ? 14 : 0) : -22 * r; end[K][s] = c * 10 - 30;
}
const PHASE = [0, 0, 1, 1, 2, 4, 0];

export function evaluate(g) {
  const b = g.b; let m = 0, e = 0, ph = 0; const pawns = [new Int8Array(10), new Int8Array(10)], minMax = [new Int8Array(10).fill(9), new Int8Array(10).fill(-1)], mat = [0, 0], bishops = [0, 0];
  const pw = [], rooks = [];
  for (let s = 0; s < 120; s++) {
    if (s & 0x88) { s += 7; continue; }
    const p = b[s]; if (!p) continue;
    const t = p & 7, c = p >> 3, sg = c ? -1 : 1, i = c ? s ^ 0x70 : s;
    m += sg * (VALUE[t] + mid[t][i]); e += sg * (VALUE[t] + end[t][i]); ph += PHASE[t]; mat[c] += VALUE[t];
    if (t === P) { const f = (s & 7) + 1, r = s >> 4; pawns[c][f]++; pw.push(s); if (c) minMax[1][f] = Math.max(minMax[1][f], r); else minMax[0][f] = Math.min(minMax[0][f], r); }
    else if (t === B) { bishops[c]++; }
    else if (t === R) rooks.push(s);
    if (t === B || t === R || t === Q || t === N) { let n = 0; for (const o of DIRS[t]) { let x = s + o; while (!(x & 0x88)) { n++; if (b[x] || t === N) break; x += o; } } const w = t === Q ? 1 : t === R ? 2 : 4; m += sg * w * (n - 6); e += sg * w * (n - 6); }
  }
  for (const s of pw) {
    const c = b[s] >> 3, sg = c ? -1 : 1, f = (s & 7) + 1, r = s >> 4;
    if (!pawns[c][f - 1] && !pawns[c][f + 1]) { m -= sg * 10; e -= sg * 14; }
    if (pawns[c][f] > 1) { m -= sg * 7; e -= sg * 12; }
    const free = c ? [f - 1, f, f + 1].every(x => minMax[0][x] >= r) : [f - 1, f, f + 1].every(x => minMax[1][x] <= r);
    if (free) { const adv = c ? 7 - r : r; m += sg * adv * adv * 1.4; e += sg * adv * adv * 3.4; if (g.race) e += sg * adv * 40; }
  }
  if (g.race) { const v = mat[0] - mat[1] + e; return Math.round(g.turn ? -v : v); }
  for (const s of rooks) { const c = b[s] >> 3, f = (s & 7) + 1; if (!pawns[c][f]) m += (c ? -1 : 1) * (pawns[c ^ 1][f] ? 9 : 18); }
  if (bishops[0] > 1) { m += 24; e += 36; } if (bishops[1] > 1) { m -= 24; e -= 36; }
  for (const c of [0, 1]) { const k = g.king[c]; if (k < 0) continue; const f = (k & 7) + 1, r = c ? 7 - (k >> 4) : k >> 4; if (r < 2 && (f < 4 || f > 6)) { let sh = 0; for (const x of [f - 1, f, f + 1]) if (x > 0 && x < 9 && pawns[c][x]) sh++; m += (c ? -1 : 1) * (sh * 9 - 14); } }
  // Drive a lone king to the edge and bring our own king closer.
  for (const c of [0, 1]) if (mat[c] >= 450 && mat[c ^ 1] === 0 && g.king[0] >= 0 && g.king[1] >= 0) {
    const k = g.king[c ^ 1], o = g.king[c], edge = Math.abs((k & 7) - 3.5) + Math.abs((k >> 4) - 3.5), gap = Math.max(Math.abs((k & 7) - (o & 7)), Math.abs((k >> 4) - (o >> 4)));
    e += (c ? -1 : 1) * (edge * 16 + (7 - gap) * 14);
  }
  ph = Math.min(24, ph); const v = (m * ph + e * (24 - ph)) / 24 + (g.turn ? -8 : 8);
  return Math.round(g.turn ? -v : v);
}

class Stop extends Error {}
const TT = new Map(), history = new Int32Array(16 * 128);
let killers = [], nodes = 0, deadline = Infinity;
const mvv = m => (m.cap ? 10000 + VALUE[m.cap & 7] * 8 - VALUE[m.p & 7] / 10 : 0) + (m.promo === Q ? 9000 : 0);
const same = (a, b) => a && a.from === b.from && a.to === b.to && a.promo === b.promo;

function order(ms, tt, ply) {
  const k = killers[ply];
  for (const m of ms) m.o = same(tt, m) ? 1e9 : mvv(m) || (same(k, m) ? 8000 : Math.min(7000, history[m.p * 128 + m.to]));
  return ms.sort((a, b) => b.o - a.o);
}
function quiet(g, a, b, ply) {
  if ((++nodes & 1023) === 0 && now() > deadline) throw new Stop();
  const check = !g.race && g.inCheck();
  if (g.race && g.racedHome()) return -(MATE - ply);
  if (!check) { const s = evaluate(g); if (s >= b || ply > 40) return s; if (s > a) a = s; } else if (ply > 40) return evaluate(g);
  let any = false;
  for (const m of order(g.pseudo(!check), null, 99)) {
    if (!g.legal(m)) continue; any = true;
    if (!check && m.cap && VALUE[m.p & 7] > VALUE[m.cap & 7] + 60 && losing(g, m)) continue;
    g.make(m); let s; try { s = -quiet(g, -b, -a, ply + 1); } finally { g.undo(); }
    if (s >= b) return s; if (s > a) a = s;
  }
  return check && !any ? -(MATE - ply) : a;
}
const losing = (g, m) => { const d = g.turn ? 16 : -16, us = g.turn ^ 8; for (const x of [m.to - d - 1, m.to - d + 1]) if (!(x & 0x88) && g.b[x] === (P | us)) return true; return false; };
const big = g => { for (let s = 0; s < 120; s++) { if (s & 0x88) { s += 7; continue; } const p = g.b[s], t = p & 7; if (p && (p & 8) === g.turn && t > P && t < K) return true; } return false; };

function search(g, d, a, b, ply, canPass = true) {
  if ((++nodes & 1023) === 0 && now() > deadline) throw new Stop();
  if (g.race && g.racedHome()) return -(MATE - ply);
  if (ply && (g.half >= 100 || g.repeats() > 1)) return 0;
  const check = !g.race && g.inCheck(); if (check) d++;
  if (d <= 0) return quiet(g, a, b, ply);
  const key = g.key(), hit = TT.get(key), a0 = a;
  if (hit && ply && hit.d >= d) { let s = hit.s; if (s > MATE - 200) s -= ply; else if (s < -MATE + 200) s += ply; if (hit.f === 0 || (hit.f === 1 && s >= b) || (hit.f === 2 && s <= a)) return s; }
  if (canPass && !check && !g.race && d >= 3 && ply && b < MATE - 200 && big(g) && evaluate(g) >= b) {
    // the position after a pass has its own key, so nothing is mixed up
    g.pass(); let s; try { s = -searchPassed(g, d - 3, -b, -b + 1, ply + 1); } finally { g.unpass(); } if (s >= b) return b;
  }
  let best = -Infinity, bm = null, n = 0;
  for (const m of order(g.pseudo(), hit?.m, ply)) {
    if (!g.legal(m)) continue; n++;
    g.make(m); let s;
    try {
      if (n === 1) s = -search(g, d - 1, -b, -a, ply + 1);
      else {
        const cut = d >= 3 && n > 4 && !m.cap && !m.promo && !check && !(g.inCheck()) ? (n > 14 ? 2 : 1) : 0;
        s = -search(g, d - 1 - cut, -a - 1, -a, ply + 1);
        if (s > a && (cut || s < b)) s = -search(g, d - 1, -b, -a, ply + 1);
      }
    } finally { g.undo(); }
    if (s > best) { best = s; bm = m; }
    if (s > a) a = s;
    if (a >= b) { if (!m.cap) { killers[ply] = m; const i = m.p * 128 + m.to; history[i] += d * d; } break; }
  }
  if (!n) return check ? -(MATE - ply) : 0;
  if (TT.size > 400_000) TT.clear();
  TT.set(key, { d, s: best > MATE - 200 ? best + ply : best < -MATE + 200 ? best - ply : best, f: best >= b ? 1 : best <= a0 ? 2 : 0, m: bm });
  return best;
}
// repeats() walks real moves, so a pass must reset the count of quiet moves.
function searchPassed(g, d, a, b, ply) { const h = g.half; g.half = 0; try { return search(g, d, a, b, ply, false); } finally { g.half = h; } }

// Best move and score. `all` gives every root move an exact score, which the weaker players need.
export function think(g, { depth = 4, ms = 1500, all = false } = {}) {
  deadline = now() + ms; nodes = 0; killers = []; history.fill(0); TT.clear();
  const depth0 = g.stack.length; let roots = g.moves().map(m => ({ m, s: 0 })), out = null;
  if (!roots.length) return null;
  roots.sort((x, y) => mvv(y.m) - mvv(x.m));
  for (let d = 1; d <= depth; d++) {
    try {
      let a = -Infinity; const row = [];
      for (const r of roots) {
        g.make(r.m); let s;
        if (all || a === -Infinity) s = -search(g, d - 1, -MATE * 2, MATE * 2, 1);
        else { s = -search(g, d - 1, -a - 1, -a, 1); if (s > a) s = -search(g, d - 1, -MATE * 2, -a, 1); }
        g.undo(); row.push({ m: r.m, s }); if (s > a) a = s;
      }
      row.sort((x, y) => y.s - x.s); roots = row; out = { best: row[0].m, score: row[0].s, depth: d, roots: row };
      if (Math.abs(out.score) > MATE - 200 && MATE - Math.abs(out.score) <= d) break;
    } catch (e) { while (g.stack.length > depth0) g.stack.at(-1).pass ? g.unpass() : g.undo(); if (!(e instanceof Stop)) throw e; break; }
    if (now() > deadline) break;
  }
  deadline = Infinity;
  return out || { best: roots[0].m, score: 0, depth: 0, roots };
}
// Exact score of one move, on the same scale as think().
export function scoreMove(g, m, opts) { g.make(m); const over = g.over(); let s; if (over) s = over.result === 'draw' ? 0 : MATE - 1; else s = -think(g, opts).score; g.undo(); return s; }

export const PLAYERS = [
  { id: 1, name: 'Pip', about: 'Just learning too. Often leaves pieces where you can take them.', depth: 1, wobble: 130, slip: .3 },
  { id: 2, name: 'Mabel', about: 'Friendly. Takes what you leave, but misses plans.', depth: 1, wobble: 70, slip: .1 },
  { id: 3, name: 'Otis', about: 'Steady. Looks a move ahead and knows some openings.', depth: 2, wobble: 60, slip: .06, book: 6 },
  { id: 4, name: 'Juno', about: 'Sharp. Spots forks and pins, and knows her openings.', depth: 3, ms: 900, wobble: 24, slip: 0, book: 12 },
  { id: 5, name: 'Magnolia', about: 'The hardest here. Thinks for a few seconds.', depth: 20, ms: 2600, wobble: 0, slip: 0, book: 20 },
];
// `book` is a function that offers known opening moves for the position.
export function choose(g, level, book, rand = Math.random) {
  const w = PLAYERS.find(x => x.id === level) || PLAYERS[1], ms = g.moves(); if (!ms.length) return null;
  if (book && w.book && g.stack.length < w.book) { const known = book(g); if (known.length) return known[Math.floor(rand() * known.length)]; }
  if (rand() < w.slip) return ms[Math.floor(rand() * ms.length)];
  const res = think(g, { depth: g.race ? w.depth + 2 : w.depth, ms: w.ms || 700, all: w.wobble > 0 });
  if (!w.wobble) return res.best;
  return res.roots.map(r => ({ m: r.m, s: r.s + (rand() + rand() + rand() - 1.5) * 1.4 * w.wobble })).sort((x, y) => y.s - x.s)[0].m;
}
