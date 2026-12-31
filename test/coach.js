import { Chess, sq } from '../public/shared/chess.js';
import { reasons, warn, threats, targets, suggest, review } from '../public/shared/coach.js';
import { choose, PLAYERS } from '../public/shared/ai.js';
const fail = (...a) => { console.error('FAILED', ...a); process.exitCode = 1; };
const kinds = (fen, u) => { const g = new Chess(fen), f = g.fen(), r = reasons(g, g.find(u)); if (g.fen() !== f) fail('board changed', fen); return r; };
const has = (fen, u, k) => { const r = kinds(fen, u); if (!r.some(x => x.k === k)) fail(`${u} should be ${k}`, fen, r); };
const not = (fen, u, k) => { const r = kinds(fen, u); if (r.some(x => x.k === k)) fail(`${u} should not be ${k}`, fen, r); };
has('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', 'd1d8', 'mate');
has('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7', 'fork');
not('r2qk3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7', 'fork'); // the queen takes the knight
has('4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1', 'f1b5', 'pin');
has('4k3/7p/8/3r4/8/2N5/8/4K3 w - - 0 1', 'c3d5', 'win');
has('rnbqkbnr/ppp3pp/4p3/3p1p2/8/4PN2/PPPP1PPP/RNBQKB1R w KQkq - 0 5', 'f3e5', 'post');
not('rnbqkbnr/pppp2pp/4p3/5p2/8/4PN2/PPPP1PPP/RNBQKB1R w KQkq - 0 5', 'f3e5', 'post'); // the d pawn can chase it
has('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'g1f3', 'develop');
has('7k/8/8/8/8/8/r7/7K w - - 0 1'.replace('r7', '6P1'), 'g2g4', 'passed');
{ const g = new Chess('rnbqkbnr/pppp1ppp/8/4p2Q/4P3/8/PPPP1PPP/RNB1KBNR b KQkq - 1 2'); const w = warn(g, g.find('g7g6')); if (!/pawn on e5|rook/.test(w?.text || '')) fail('g6 loses the e5 pawn and the rook', w); }
{ const g = new Chess(); for (const u of ['f2f3', 'e7e5']) g.move(u); const w = warn(g, g.find('g2g4')); if (!/checkmate/.test(w?.text || '')) fail('fool\'s mate', w); }
{ const g = new Chess('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1'); const w = warn(g, g.find('g1g6')); if (!/stalemate/.test(w?.text || '')) fail('stalemate', w); }
{ const g = new Chess(); for (const u of ['e2e4', 'e7e5', 'g1f3']) g.move(u); const t = threats(g); if (!/pawn on e5/.test(t.text)) fail('e5 is attacked', t.text); if (warn(g, g.find('b8c6'))) fail('Nc6 is fine'); }
{ const t = targets(new Chess('4k3/8/3p4/8/8/5N2/8/4K3 w - - 0 1'), sq('f3')); if (t.find(x => x.to === sq('e5')).kind !== 'risk' || t.find(x => x.to === sq('d4')).kind !== 'safe') fail('targets', t); }
{ const g = new Chess(); for (const u of ['e2e4', 'e7e5', 'g1f3', 'b8c6']) g.move(u); const w = warn(g, g.find('f3e5')); if (!/knight on e5 could be taken by the knight on c6/.test(w?.text || '')) fail('Nxe5 loses the knight', w); if (warn(g, g.find('f1c4'))) fail('Bc4 is fine'); }
// Play whole games; the guide must never break the board or suggest something illegal.
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let n = 0;
for (let k = 0; k < 6; k++) {
  const g = new Chess();
  while (!g.over() && g.stack.length < 90) { const f = g.fen(), t = threats(g), s = suggest(g, { ms: 25, depth: 3 }); for (const m of g.moves().slice(0, 4)) reasons(g, m); if (g.fen() !== f || !g.find(s.uci) || !s.why) fail('guide', f, s); if (t.check !== true && t.loose.some(x => !g.b[x.s])) fail('threat'); g.move(choose(g, 1 + k % 3, null, rand)); n++; }
  if (k < 2) { const r = review({}, g.history(), 0, Chess, undefined, 15); if (!Array.isArray(r.moments)) fail('review'); }
}
{ // the recap: a hung knight and a missed checkmate must both be found, with the better move
  const rv = (moves, side, fen) => review({ fen }, moves, side, Chess, undefined, 120), chk = r => { for (const m of r.moments) { const g = new Chess(m.fen); if (!g.find(m.best) || m.best === m.played || !m.why || !m.cost) fail('recap moment', m); for (const x of m.line) if (!g.move(x.u)) fail('recap line', m); } if (r.good + r.moments.length !== r.total && r.moments.length < 10) fail('recap count', r); return r; };
  let r = chk(rv(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f3e5', 'c6e5', 'd2d4', 'e5g6'], 0)); if (!r.moments.some(m => m.played === 'f3e5' && /taken by the knight/.test(m.cost))) fail('recap misses Nxe5', r.moments);
  r = chk(rv(['f2f3', 'e7e5', 'g2g4', 'a7a6', 'e2e4', 'h7h6'], 8)); if (!r.moments.some(m => m.played === 'a7a6' && m.best === 'd8h4')) fail('recap misses checkmate', r.moments);
  r = chk(rv(['f2f3', 'e7e5', 'g2g4', 'd8h4'], 0)); if (!r.moments.some(m => m.played === 'g2g4' && /checkmate/.test(m.cost))) fail('recap misses the losing move', r.moments);
  r = chk(rv(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d3', 'd7d6'], 0)); if (r.moments.length) fail('recap faults good moves', r.moments);
}
if (!process.exitCode) console.log(`Guide: ok (${n} positions)`);
