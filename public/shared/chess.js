// The rules of chess. Squares are 0x88: file + rank * 16, so a1 is 0 and h8 is 119.
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, WHITE = 0, BLACK = 8;
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const NAMES = { [P]: 'pawn', [N]: 'knight', [B]: 'bishop', [R]: 'rook', [Q]: 'queen', [K]: 'king' };
const LET = ' PNBRQK';
export const sq = s => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 16;
export const sqName = i => 'abcdefgh'[i & 7] + ((i >> 4) + 1);
export const typeOf = p => p & 7, colorOf = p => p & 8;
export const pieceLetter = p => (p & 8 ? LET[p & 7].toLowerCase() : LET[p & 7]);
export const DIRS = { [N]: [31, 33, 14, 18, -31, -33, -14, -18], [B]: [15, 17, -15, -17], [R]: [1, -1, 16, -16], [Q]: [1, -1, 16, -16, 15, 17, -15, -17], [K]: [1, -1, 16, -16, 15, 17, -15, -17] };
const slides = t => t === B || t === R || t === Q;

let seed = 20261229; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z1 = Array.from({ length: 15 }, () => Int32Array.from({ length: 128 }, rnd)), Z2 = Array.from({ length: 15 }, () => Int32Array.from({ length: 128 }, rnd));
const ZC = [Int32Array.from({ length: 16 }, rnd), Int32Array.from({ length: 16 }, rnd)], ZE = [Int32Array.from({ length: 8 }, rnd), Int32Array.from({ length: 8 }, rnd)], ZT = [rnd(), rnd()];
const CASTLE_LOSS = new Uint8Array(128).fill(15); CASTLE_LOSS[4] = 12; CASTLE_LOSS[0] = 13; CASTLE_LOSS[7] = 14; CASTLE_LOSS[116] = 3; CASTLE_LOSS[112] = 7; CASTLE_LOSS[119] = 11;

export class Chess {
  // race: a pawns-only game with no kings. The first pawn across wins.
  constructor(fen = START, { race = false } = {}) { this.race = race; this.load(fen); }

  load(fen) {
    const [rows, turn = 'w', castle = '-', ep = '-', half = 0, full = 1] = fen.trim().split(/\s+/);
    this.b = new Uint8Array(128); this.king = [-1, -1]; this.h1 = 0; this.h2 = 0; this.stack = [];
    rows.split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += +c; else { const t = LET.indexOf(c.toUpperCase()); this.put((7 - i) * 16 + f, t | (c === c.toUpperCase() ? 0 : 8)); f++; } } });
    this.turn = turn === 'w' ? WHITE : BLACK;
    this.castle = [...'KQkq'].reduce((a, c, i) => a | (castle.includes(c) ? 1 << i : 0), 0);
    this.ep = ep === '-' ? -1 : sq(ep); this.half = +half; this.full = +full;
    this.fen0 = this.fen();
  }
  put(s, p) { this.b[s] = p; this.h1 ^= Z1[p][s]; this.h2 ^= Z2[p][s]; if ((p & 7) === K) this.king[p >> 3] = s; }
  drop(s) { const p = this.b[s]; this.b[s] = 0; this.h1 ^= Z1[p][s]; this.h2 ^= Z2[p][s]; return p; }
  get(name) { return this.b[typeof name === 'string' ? sq(name) : name]; }
  // A number that identifies the position, for the search table and for repetition.
  key() {
    let e1 = 0, e2 = 0;
    if (this.ep >= 0) { const d = this.turn === WHITE ? -16 : 16, me = P | this.turn; for (const s of [this.ep + d - 1, this.ep + d + 1]) if (!(s & 0x88) && this.b[s] === me) { e1 = ZE[0][this.ep & 7]; e2 = ZE[1][this.ep & 7]; } }
    const t = this.turn ? 1 : 0;
    return ((this.h1 ^ ZC[0][this.castle] ^ e1 ^ (t && ZT[0])) >>> 0) * 1048576 + (((this.h2 ^ ZC[1][this.castle] ^ e2 ^ (t && ZT[1])) >>> 0) & 1048575);
  }
  fen() {
    let out = '';
    for (let r = 7; r >= 0; r--) { let gap = 0; for (let f = 0; f < 8; f++) { const p = this.b[r * 16 + f]; if (!p) gap++; else { if (gap) out += gap; gap = 0; out += pieceLetter(p); } } if (gap) out += gap; if (r) out += '/'; }
    return `${out} ${this.turn ? 'b' : 'w'} ${[...'KQkq'].filter((_, i) => this.castle >> i & 1).join('') || '-'} ${this.ep < 0 ? '-' : sqName(this.ep)} ${this.half} ${this.full}`;
  }

  attacked(s, by) {
    const b = this.b, d = by === WHITE ? -16 : 16;
    for (const x of [s + d - 1, s + d + 1]) if (!(x & 0x88) && b[x] === (P | by)) return true;
    for (const o of DIRS[N]) { const x = s + o; if (!(x & 0x88) && b[x] === (N | by)) return true; }
    for (let i = 0; i < 8; i++) {
      const o = DIRS[Q][i], line = i < 4 ? R : B; let x = s + o, n = 0;
      while (!(x & 0x88)) { const p = b[x]; n++; if (p) { if ((p & 8) === by) { const t = p & 7; if (t === Q || t === line || (t === K && n === 1)) return true; } break; } x += o; }
    }
    return false;
  }
  // Squares holding pieces of color `by` that reach s, whether or not they are pinned.
  attackers(s, by) {
    const out = [], b = this.b;
    for (let x = 0; x < 120; x++) { if (x & 0x88) continue; const p = b[x]; if (p && (p & 8) === by && x !== s && this.reaches(x, s)) out.push(x); }
    return out;
  }
  // Does the piece on `from` hit square `to` in the current position?
  reaches(from, to) {
    const p = this.b[from], t = p & 7, d = to - from;
    if (t === P) return d === (p & 8 ? -15 : 15) || d === (p & 8 ? -17 : 17);
    if (t === N || t === K) return DIRS[t].includes(d);
    for (const o of DIRS[t]) { let x = from + o; while (!(x & 0x88)) { if (x === to) return true; if (this.b[x]) break; x += o; } }
    return false;
  }
  inCheck(c = this.turn) { const k = this.king[c >> 3]; return k >= 0 && this.b[k] === (K | c) && this.attacked(k, c ^ 8); }

  pseudo(capsOnly = false) {
    const out = [], b = this.b, us = this.turn, up = us ? -16 : 16, home = us ? 6 : 1, last = us ? 0 : 7;
    const add = (from, to, flag = 0, cap = b[to]) => { const p = b[from]; if ((p & 7) === P && to >> 4 === last) { for (const promo of this.race ? [Q] : [Q, N, R, B]) out.push({ from, to, p, cap, promo, flag }); } else out.push({ from, to, p, cap, promo: 0, flag }); };
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) { s += 7; continue; }
      const p = b[s]; if (!p || (p & 8) !== us) continue; const t = p & 7;
      if (t === P) {
        if (!b[s + up] && !((s + up) & 0x88)) { if (!capsOnly || (s + up) >> 4 === last) add(s, s + up); if (!capsOnly && s >> 4 === home && !b[s + 2 * up]) add(s, s + 2 * up, 1); }
        for (const o of [up - 1, up + 1]) { const x = s + o; if (x & 0x88) continue; if (b[x] && (b[x] & 8) !== us) add(s, x); else if (x === this.ep && !b[x]) add(s, x, 2, P | (us ^ 8)); }
        continue;
      }
      for (const o of DIRS[t]) { let x = s + o; while (!(x & 0x88)) { const q = b[x]; if (q) { if ((q & 8) !== us) add(s, x); break; } if (!capsOnly) add(s, x); if (!slides(t)) break; x += o; } }
      if (t === K && !capsOnly) {
        const row = us ? 112 : 0, bits = us ? this.castle >> 2 : this.castle, them = us ^ 8;
        if (s === row + 4 && bits & 3 && !this.attacked(s, them)) {
          if (bits & 1 && b[row + 7] === (R | us) && !b[row + 5] && !b[row + 6] && !this.attacked(row + 5, them) && !this.attacked(row + 6, them)) add(s, row + 6, 3);
          if (bits & 2 && b[row] === (R | us) && !b[row + 1] && !b[row + 2] && !b[row + 3] && !this.attacked(row + 3, them) && !this.attacked(row + 2, them)) add(s, row + 2, 4);
        }
      }
    }
    return out;
  }
  legal(m) { this.make(m); const ok = !this.inCheck(this.turn ^ 8); this.undo(); return ok; }
  moves(capsOnly = false) { if (this.race && this.racedHome()) return []; return this.pseudo(capsOnly).filter(m => this.legal(m)); }

  make(m) {
    const b = this.b, us = this.turn;
    this.stack.push({ m, castle: this.castle, ep: this.ep, half: this.half, h1: this.h1, h2: this.h2, key: this.key() });
    if (m.flag === 2) this.drop(m.to + (us ? 16 : -16)); else if (b[m.to]) this.drop(m.to);
    const p = this.drop(m.from); this.put(m.to, m.promo ? m.promo | us : p);
    if (m.flag === 3) { this.drop(m.to + 1); this.put(m.to - 1, R | us); } else if (m.flag === 4) { this.drop(m.to - 2); this.put(m.to + 1, R | us); }
    this.castle &= CASTLE_LOSS[m.from] & CASTLE_LOSS[m.to];
    this.ep = m.flag === 1 ? (m.from + m.to) >> 1 : -1;
    this.half = (p & 7) === P || m.cap ? 0 : this.half + 1;
    if (us) this.full++;
    this.turn ^= 8;
  }
  undo() {
    const s = this.stack.pop(); if (!s) return null;
    const m = s.m, b = this.b; this.turn ^= 8; const us = this.turn; if (us) this.full--;
    b[m.to] = 0; b[m.from] = m.p; if ((m.p & 7) === K) this.king[us >> 3] = m.from;
    if (m.flag === 2) b[m.to + (us ? 16 : -16)] = m.cap; else if (m.cap) { b[m.to] = m.cap; if ((m.cap & 7) === K) this.king[m.cap >> 3] = m.to; }
    if (m.flag === 3) { b[m.to - 1] = 0; b[m.to + 1] = R | us; } else if (m.flag === 4) { b[m.to + 1] = 0; b[m.to - 2] = R | us; }
    this.castle = s.castle; this.ep = s.ep; this.half = s.half; this.h1 = s.h1; this.h2 = s.h2;
    return m;
  }
  // Skip a turn, to ask "what if they could move now?"
  pass() { this.stack.push({ pass: true, ep: this.ep }); this.ep = -1; this.turn ^= 8; }
  unpass() { this.ep = this.stack.pop().ep; this.turn ^= 8; }

  uci(m) { return sqName(m.from) + sqName(m.to) + (m.promo ? LET[m.promo].toLowerCase() : ''); }
  find(u) { const from = sq(u), to = sq(u.slice(2)), promo = u[4] ? LET.indexOf(u[4].toUpperCase()) : 0; return this.moves().find(m => m.from === from && m.to === to && (m.promo === promo || (!promo && m.promo === Q))) || null; }
  move(u) { const m = typeof u === 'string' ? this.find(u) : u; if (!m) return null; this.make(m); return m; }
  history() { return this.stack.map(s => this.uci(s.m)); }

  san(m) {
    let s;
    if (m.flag === 3) s = 'O-O'; else if (m.flag === 4) s = 'O-O-O';
    else {
      const t = m.p & 7;
      if (t === P) s = (m.cap ? 'abcdefgh'[m.from & 7] + 'x' : '') + sqName(m.to) + (m.promo ? '=' + LET[m.promo] : '');
      else {
        const twins = this.moves().filter(x => x.p === m.p && x.to === m.to && x.from !== m.from); let who = '';
        if (twins.length) who = twins.every(x => (x.from & 7) !== (m.from & 7)) ? sqName(m.from)[0] : twins.every(x => x.from >> 4 !== m.from >> 4) ? sqName(m.from)[1] : sqName(m.from);
        s = LET[t] + who + (m.cap ? 'x' : '') + sqName(m.to);
      }
    }
    this.make(m); if (this.inCheck()) s += this.moves().length ? '+' : '#'; this.undo();
    return s;
  }
  fromSan(s) { const want = s.replace(/[+#!?]/g, ''); return this.moves().find(m => this.san(m).replace(/[+#]/g, '') === want) || null; }

  racedHome() { for (let f = 0; f < 8; f++) { const a = this.b[112 + f], z = this.b[f]; if (a && !(a & 8)) return 'w'; if (z && z & 8) return 'b'; } return null; }
  repeats() { const k = this.key(); let n = 1; for (let i = this.stack.length - 1, back = this.half; i >= 0 && back > 0; i--, back--) if (this.stack[i].key === k) n++; return n; }
  bare() { // neither side could ever give checkmate
    const minor = []; for (let s = 0; s < 120; s++) { if (s & 0x88) continue; const t = this.b[s] & 7; if (!t || t === K) continue; if (t === P || t === R || t === Q) return false; minor.push([t, ((s & 7) + (s >> 4)) & 1]); }
    return minor.length < 2 || minor.every(([t, c]) => t === B && c === minor[0][1]);
  }
  // null while the game is going, or { result: 'w' | 'b' | 'draw', why }
  over() {
    if (this.race) { const w = this.racedHome(); if (w) return { result: w, why: 'race' }; return this.moves().length ? null : { result: 'draw', why: 'stuck' }; }
    if (!this.moves().length) return this.inCheck() ? { result: this.turn ? 'w' : 'b', why: 'checkmate' } : { result: 'draw', why: 'stalemate' };
    if (this.bare()) return { result: 'draw', why: 'material' };
    if (this.half >= 100) return { result: 'draw', why: 'fifty' };
    if (this.repeats() >= 3) return { result: 'draw', why: 'repetition' };
    return null;
  }
}
export const replay = (list, fen, opts) => { const g = new Chess(fen, opts); for (const u of list) if (!g.move(u)) throw new Error(`Illegal move ${u}`); return g; };
