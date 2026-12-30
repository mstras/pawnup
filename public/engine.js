// Runs the computer player and the guide away from the page, so the board never freezes.
import { Chess, START } from './shared/chess.js';
import { choose, think, scoreMove, isMate } from './shared/ai.js';
import { threats, suggest, warn, review, reasons, sayMove } from './shared/coach.js';
import { book } from './openings.js';

onmessage = e => {
  const { id, op, fen = START, race = false, moves = [], a = {} } = e.data; let out = null;
  try {
    const g = new Chess(fen, { race }); if (op !== 'review') for (const u of moves) g.move(u);
    if (op === 'guide') { const t = threats(g), s = suggest(g, { ms: 550, depth: 12 }); out = { check: !!t.check, text: t.text, danger: t.loose.map(x => x.s), by: t.check ? t.by : t.loose.slice(0, 1).flatMap(x => x.by.slice(0, 1)), mate: !!t.mate, s: s && { uci: s.uci, say: s.say, why: s.why, score: s.score } }; }
    else if (op === 'move') out = g.uci(choose(g, a.level, fen === START && !race ? book : null));
    else if (op === 'judge') out = warn(g, g.find(a.u), a.best);
    else if (op === 'review') out = review({ fen, race }, moves, a.side, Chess, p => postMessage({ id, progress: p }));
    else if (op === 'better') { const m = g.find(a.u), best = think(g, { ms: 400, depth: 9 }), s = scoreMove(g, m, { ms: 400, depth: 8 }); out = { ok: g.uci(m) === a.best || best.score - s < 60 || (isMate(s) && s > 0), say: sayMove(g, m), why: reasons(g, m).slice(0, 2).map(x => x.t).join(' '), cost: warn(g, m, best.score)?.text || '' }; }
  } catch (err) { console.error(err); out = null; }
  postMessage({ id, out });
};
