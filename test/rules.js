import { Chess } from '../public/shared/chess.js';
const perft = (g, d) => { const ms = g.moves(); if (d === 1) return ms.length; let n = 0; for (const m of ms) { g.make(m); n += perft(g, d - 1); g.undo(); } return n; };
// Known move counts for well-known test positions
for (const [fen, d, want] of [
  [undefined, 4, 197281],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
]) { const g = new Chess(fen), f = g.fen(), n = perft(g, d); if (n !== want) throw new Error(`perft ${fen}: ${n}, expected ${want}`); if (g.fen() !== f) throw new Error('undo left a mess'); }
const over = (fen, why) => { const o = new Chess(fen).over(); if ((o?.why ?? null) !== why) throw new Error(`${fen}: ${o?.why}, expected ${why}`); };
over('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', 'stalemate'); over('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1', 'checkmate'); over('7k/8/6K1/8/8/8/8/6N1 b - - 0 1', 'material'); over('7k/8/6K1/8/8/8/8/6R1 w - - 0 1', null);
const g = new Chess(); for (let i = 0; i < 2; i++) for (const u of ['g1f3', 'g8f6', 'f3g1', 'f6g8']) g.move(u);
if (g.over()?.why !== 'repetition') throw new Error('repetition missed');
const r = new Chess('8/P7/8/8/8/8/7p/8 w - - 0 1', { race: true }); r.move('a7a8'); if (r.over()?.result !== 'w') throw new Error('race');
console.log('Rules: ok');
