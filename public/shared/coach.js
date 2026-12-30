// The guide. Everything it says is checked on the board before it is said.
import { P, N, B, R, Q, K, NAMES, DIRS, sqName, typeOf } from './chess.js';
import { VALUE, MATE, think, scoreMove, isMate } from './ai.js';

const WORTH = { ...VALUE, [N]: 300, [B]: 300, [Q]: 900, [K]: 10000 };
const worth = p => WORTH[p & 7];
const name = p => NAMES[p & 7];
const at = (g, s) => `${name(g.b[s])} on ${sqName(s)}`;
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
const cap1 = s => s[0].toUpperCase() + s.slice(1);

// What the side to move wins by capturing on square s, if both sides trade sensibly there.
export function gain(g, s, n = 0) {
  if (!g.b[s] || n > 12) return 0;
  let best = 0;
  for (const m of g.moves(true)) {
    if (m.to !== s || !m.cap || (m.promo && m.promo !== Q)) continue;
    g.make(m); const v = worth(m.cap) + (m.promo ? 800 : 0) - gain(g, s, n + 1); g.undo();
    if (v > best) best = v;
  }
  return best;
}
const asIf = (g, color, fn) => { if (g.turn === color) return fn(); g.pass(); try { return fn(); } finally { g.unpass(); } };
// Pieces of `color` that the other side could win if it were their move now.
export function loose(g, color) {
  if (!g.race && g.inCheck(color)) return [];
  return asIf(g, color ^ 8, () => {
    const out = [];
    for (let s = 0; s < 120; s++) { if (s & 0x88) continue; const p = g.b[s]; if (!p || (p & 8) !== color || (p & 7) === K) continue; const loss = gain(g, s); if (loss > 0) out.push({ s, p, loss, by: g.moves(true).filter(m => m.to === s).map(m => m.from) }); }
    return out.sort((a, b) => b.loss - a.loss);
  });
}
export const mateIn1 = g => g.moves().find(m => { g.make(m); const o = g.over(); g.undo(); return o?.why === 'checkmate'; }) || null;

export function sayMove(g, m) {
  if (m.flag === 3) return 'castle on the king\'s side'; if (m.flag === 4) return 'castle on the queen\'s side';
  const who = name(m.p);
  if (m.flag === 2) return `pawn takes pawn on ${sqName(m.to)} (en passant)`;
  return (m.cap ? `${who} takes ${name(m.cap)} on ${sqName(m.to)}` : `${who} to ${sqName(m.to)}`) + (m.promo ? `, becoming a ${NAMES[m.promo]}` : '');
}

// Where a piece can go, and what happens to it there.
export function targets(g, from) {
  const seen = new Map();
  for (const m of g.moves()) {
    if (m.from !== from || seen.has(m.to)) continue;
    g.make(m); const back = gain(g, m.to); g.undo();
    const net = (m.cap ? worth(m.cap) : 0) + (m.promo ? 800 : 0) - back;
    seen.set(m.to, { to: m.to, cap: !!m.cap, kind: net < 0 ? 'risk' : m.cap ? 'take' : 'safe' });
  }
  return [...seen.values()];
}

const CENTER = [51, 52, 67, 68];
// True things about a move, most important first. Each is { k, t }.
export function reasons(g, m) {
  const us = g.turn, them = us ^ 8, out = [], add = (k, t) => out.push({ k, t }), my = name(m.p);
  const before = loose(g, us), wasCheck = !g.race && g.inCheck();
  g.make(m);
  try {
    const over = g.over();
    if (over?.why === 'checkmate') { add('mate', 'It\'s checkmate!'); return out; }
    if (over?.why === 'race') { add('mate', 'It reaches the far side and wins.'); return out; }
    if (over?.result === 'draw') { add('draw', over.why === 'stalemate' ? 'It leaves your opponent with no legal move, so the game is a draw.' : 'It ends the game as a draw.'); return out; }
    const back = gain(g, m.to), now = g.b[m.to], safe = back === 0, takers = g.moves(true).filter(x => x.to === m.to).length;
    if (m.promo) add('promo', `The pawn becomes a ${NAMES[m.promo]}${safe ? ' and is safe there' : ''}.`);
    else if (m.cap) {
      const v = worth(m.cap), net = v - back;
      if (net > 0 && !takers) add('win', `It takes a ${name(m.cap)}, and nothing can take back.`);
      else if (net > 0 && safe) add('win', `It takes a ${name(m.cap)}, and taking back would cost your opponent more.`);
      else if (net > 0) add('win', `You give up the ${my} but get a ${name(m.cap)}, which is worth more.`);
      else if (net === 0) add('trade', `It's an even trade: your ${my} for their ${name(m.cap)}.`);
    }
    const nowLoose = loose(g, us);
    if (wasCheck) add('escape', typeOf(m.p) === K ? 'It moves your king out of check.' : m.cap && g.stack.at(-1).m.to === m.to && !m.flag ? 'It takes the piece giving check.' : 'It blocks the check.');
    const saved = before.filter(x => (x.s === m.from ? !nowLoose.some(y => y.s === m.to) : !nowLoose.some(y => y.s === x.s) && g.b[x.s] === x.p));
    if (saved.length && !m.cap) { const x = saved[0]; add('save', x.s === m.from ? `Your ${my} could have been taken, and now it's safe.` : `It protects your ${name(x.p)} on ${sqName(x.s)}, which was in danger.`); }
    if (!g.race) {
      const check = g.inCheck(), hits = [];
      for (let s = 0; s < 120; s++) { if (s & 0x88) continue; const p = g.b[s]; if (p && (p & 8) === them && (p & 7) !== P && g.reaches(m.to, s)) hits.push(s); }
      // a target counts if winning it is real: worth more than the attacker, or free to take
      const real = hits.filter(s => (g.b[s] & 7) === K || worth(g.b[s]) > worth(now) || !g.attackers(s, them).length);
      if (safe && real.length > 1) add('fork', `It attacks the ${list(real.sort((a, b) => worth(g.b[b]) - worth(g.b[a])).map(s => name(g.b[s])))} at the same time. That's a fork.`);
      else if (check) add('check', g.reaches(m.to, g.king[them >> 3]) ? 'It gives check, so your opponent has to answer it.' : 'Moving it uncovers a check from the piece behind.');
      if (safe && [B, R, Q].includes(now & 7)) for (const o of DIRS[now & 7]) {
        let x = m.to + o, first = -1;
        while (!(x & 0x88)) { const p = g.b[x]; if (p) { if (first < 0) { if ((p & 8) !== them || (p & 7) === K) break; first = x; } else { if (p === (K | them)) add('pin', `It pins the ${name(g.b[first])} on ${sqName(first)}. If that piece leaves the line, the king is in check.`); break; } } x += o; }
      }
      if (safe && real.length === 1 && !check) add('attack', `It attacks the ${at(g, real[0])}.`);
    }
    const few = count(g) <= 12, early = g.full <= 12, home = us ? 7 : 0;
    if (m.flag === 3 || m.flag === 4) add('castle', 'It tucks your king away safely and brings a rook into the game.');
    else if (early && !few && (typeOf(m.p) === N || typeOf(m.p) === B) && m.from >> 4 === home && safe) { const c = CENTER.filter(s => g.reaches(m.to, s)); add('develop', `It brings a ${my} into the game${c.length ? `, watching the center` : ''}.`); }
    else if (early && !few && typeOf(m.p) === P && CENTER.includes(m.to) && safe) add('center', 'It puts a pawn in the center, where it controls important squares.');
    else if (early && !few && typeOf(m.p) === P && safe && CENTER.some(s => g.reaches(m.to, s))) add('center', 'It helps you control the center.');
    if (typeOf(m.p) === P && !m.promo && (g.race || passed(g, m.to))) { const left = us ? m.to >> 4 : 7 - (m.to >> 4); if (left <= 4 && safe) add('passed', left === 1 ? 'The pawn is one step from becoming a queen.' : g.race ? `The pawn is ${left} steps from the far side.` : `No enemy pawn can stop this one, and it's ${left} steps from becoming a queen.`); }
    if (few && typeOf(m.p) === K && !wasCheck) add('king', 'With few pieces left, your king is safe to join in.');
    if (typeOf(m.p) === R && !g.race && safe && !file(g, m.to & 7) && file(g, m.from & 7)) add('file', 'The rook gets an open column with no pawns in its way.');
  } finally { g.undo(); }
  return out;
}
const count = g => { let n = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88) && g.b[s]) n++; return n; };
const file = (g, f) => { for (let r = 0; r < 8; r++) if ((g.b[r * 16 + f] & 7) === P) return true; return false; };
export function passed(g, s) { const c = g.b[s] & 8, d = c ? -16 : 16; for (let x = s + d; !(x & 0x88); x += d) for (const y of [x - 1, x, x + 1]) if (!(y & 0x88) && g.b[y] === (P | (c ^ 8))) return false; return true; }

// What the other side is up to, for the player about to move.
export function threats(g) {
  const us = g.turn;
  if (!g.race && g.inCheck()) { const by = g.attackers(g.king[us >> 3], us ^ 8); return { check: true, by, text: `You're in check from the ${list(by.map(s => at(g, s)))}. You have to move your king, block, or take the attacker.`, loose: [] }; }
  const l = loose(g, us), mate = g.race ? null : asIf(g, us ^ 8, () => { const m = mateIn1(g); return m && { ...m, say: sayMove(g, m) }; });
  const text = mate ? `Careful: your opponent is threatening checkmate with ${mate.say}.`
    : l.length ? `Your ${at(g, l[0].s)} can be taken by the ${at(g, l[0].by[0])}.${l.length > 1 ? ` Your ${list(l.slice(1, 3).map(x => at(g, x.s)))} ${l.length > 2 ? 'are' : 'is'} in danger too.` : ''}` : '';
  return { mate, loose: l, text };
}

export function suggest(g, { ms = 600, depth = 12 } = {}) {
  const r = think(g, { depth, ms }); if (!r) return null;
  const why = reasons(g, r.best), had = r.score;
  let t = why.slice(0, 2).map(x => x.t).join(' ');
  if (isMate(had) && had > 0 && why[0]?.k !== 'mate') { const n = Math.ceil((MATE - had) / 2); t = `It leads to ${n <= 1 ? 'checkmate' : `checkmate in ${n} moves, whatever your opponent does`}. ${why[0]?.t || ''}`.trim(); }
  return { m: r.best, uci: g.uci(r.best), score: had, say: sayMove(g, r.best), why: t || (had < -500 ? 'You\'re behind, and this puts up the most resistance.' : 'It keeps your pieces safe and working together.'), kinds: why.map(x => x.k) };
}

// Before a move is played: is it about to cost something?
export function warn(g, m, best, { ms = 350, depth = 8 } = {}) {
  const us = g.turn, ahead = best ?? think(g, { ms, depth }).score;
  g.make(m); let over = g.over(), mate = null, l = [];
  if (!over) { mate = g.race ? null : mateIn1(g); if (mate) mate = { ...mate, say: sayMove(g, mate) }; l = loose(g, us); }
  g.undo();
  if (over) return over.why === 'stalemate' && ahead > 200 ? { drop: ahead, text: 'Your opponent isn\'t in check but would have no legal move. That\'s stalemate, and the game would be a draw.' } : null;
  if (mate) return { drop: MATE, text: `Your opponent could answer with ${mate.say}, and that's checkmate.`, uci: g.uci(mate) };
  const s = scoreMove(g, m, { ms, depth }), drop = ahead - s;
  const plain = l.length && l[0].loss - (m.cap ? worth(m.cap) : 0) >= 150; // a piece simply lost
  if (drop < (plain ? 80 : 150) || ahead < -900 || (s > 900 && !isMate(ahead)) ) return null;
  if (l.length && l[0].loss >= 100) {
    g.make(m); const x = l[0], text = `Your ${at(g, x.s)} could be taken by the ${at(g, x.by[0])}${m.cap ? ', and you\'d lose more than you gained' : ''}.`; const uci = sqName(x.by[0]) + sqName(x.s); g.undo();
    return { drop, text, uci };
  }
  if (drop < 220) return null;
  g.make(m); const r = think(g, { ms, depth }), say = r && sayMove(g, r.best), uci = r && g.uci(r.best), win = r && reasons(g, r.best)[0]; g.undo();
  return r && { drop, uci, text: `Your opponent has a strong reply: ${say}.${isMate(r.score) && r.score > 0 ? ' It leads to checkmate.' : win?.k === 'fork' ? ' It would attack two of your pieces at once.' : ' You would end up worse off a few moves later.'}` };
}

// After a game: the moments that mattered most for one side.
export function review(start, moves, side, Game, progress = () => {}, ms = 140) {
  const g = new Game(start.fen, { race: start.race }), found = [], mine = moves.filter((_, i) => ((g.turn ? 1 : 0) + i) % 2 === (side ? 1 : 0)).length; let n = 0, good = 0;
  for (const u of moves) {
    if (g.turn === side) {
      const m = g.find(u), r = think(g, { ms, depth: 9 }), same = g.uci(r.best) === g.uci(m), s = same ? r.score : scoreMove(g, m, { ms, depth: 8 }), drop = Math.max(0, r.score - s);
      if (drop < 60) good++;
      // skip moments when the game was already decided either way
      if (drop >= 130 && r.score > -600 && (s < 700 || isMate(r.score))) {
        const w = warn(g, m, r.score, { ms: 200, depth: 6 }), why = reasons(g, r.best);
        found.push({ i: g.stack.length, fen: g.fen(), played: u, playedSay: sayMove(g, m), best: g.uci(r.best), bestSay: sayMove(g, r.best), why: why.slice(0, 2).map(x => x.t).join(' ') || 'It keeps your pieces safe and working together.', cost: w?.text || '', reply: w?.uci || null, drop: Math.min(drop, 2000), score: r.score });
      }
      progress(++n / Math.max(1, mine));
    }
    g.move(u);
  }
  return { moments: found.sort((a, b) => b.drop - a.drop).slice(0, 3).sort((a, b) => a.i - b.i), good, total: mine };
}
export { cap1, list, worth };
