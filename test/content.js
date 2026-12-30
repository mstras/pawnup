// Plays through every lesson, practice position and opening line.
import { Chess, sq, START } from '../public/shared/chess.js';
import { loose, gain } from '../public/shared/coach.js';
import { think } from '../public/shared/ai.js';
import { LESSONS, PRACTICE, RACE_FEN } from '../public/lessons.js';
import { OPENINGS, nameOf, book } from '../public/openings.js';
let bad = 0; const fail = (...a) => { bad++; console.error('FAILED', ...a); };
const load = f => new Chess(f === 'start' ? START : f);
let steps = 0;
for (const L of LESSONS) for (const [i, st] of L.steps.entries()) {
  steps++; const t = st.task, where = `${L.id} ${i + 1}`; let g = st.fen && load(st.fen);
  if (t && ['move', 'seq'].includes(t.k) && (g.turn ? 'b' : 'w') !== (st.side || 'w')) fail(where, 'the learner should sit at the bottom');
  if (!t) continue;
  if (t.k === 'choice') { if (!t.choices[t.ok]) fail(where, 'answer'); }
  else if (t.k === 'tap') { if (!t.ok.every(s => /^[a-h][1-8]$/.test(s))) fail(where, 'square'); }
  else if (t.k === 'move') {
    const ms = g.moves(), us = g.turn;
    const ok = m => { g.make(m); const r = t.ok === 'mate' ? g.over()?.why === 'checkmate' : !loose(g, us).length && !g.over(); g.undo(); return r; };
    if (Array.isArray(t.ok)) { for (const u of t.ok) if (!g.find(u) || g.uci(g.find(u)) !== u) fail(where, u, 'not legal'); if (ms.length === t.ok.length && ms.length > 4) fail(where, 'nothing to get wrong'); } else if (!ms.some(ok) || ms.every(ok)) fail(where, t.ok);
  } else if (t.k === 'seq') { for (const u of t.moves) if (!g.move(u)) fail(where, u); if (t.say.length !== Math.ceil(t.moves.length / 2)) fail(where, 'prompts'); if (L.id === 'mates' && g.over()?.why !== 'checkmate') fail(where, 'should end in checkmate'); }
  else if (t.k === 'stars') { // fewest moves to collect every star
    let q = [[g.fen(), t.stars]], n = 0, seen = new Set(), done = false;
    while (q.length && n <= t.par && !done) { const next = []; for (const [f, left] of q) { if (!left.length) { done = true; break; } const p = new Chess(f); for (const m of p.moves()) { const u = p.uci(m); p.make(m); p.turn = 0; p.ep = -1; const f2 = p.fen(), l2 = left.filter(s => s !== u.slice(2, 4)), k = f2.split(' ')[0] + l2; if (!seen.has(k)) { seen.add(k); next.push([f2, l2]); } p.turn = 8; p.undo(); } } if (!done) { q = next; n++; } }
    if (!done || n !== t.par) fail(where, `stars take ${done ? n : 'more than ' + t.par}, not ${t.par}`);
  } else fail(where, 'unknown task');
}
for (const p of PRACTICE) { const g = new Chess(p.race ? RACE_FEN : p.fen, { race: p.race }); if (g.over()) fail(p.id, 'already over'); }
let lines = 0;
for (const o of OPENINGS) for (const l of o.lines) {
  lines++; const g = new Chess();
  for (const m of l.moves) { if (/checkmate/i.test(m.note) && m.san.endsWith('#') !== /Checkmate in two moves|deliver checkmate/.test(m.note)) { if (m.san.endsWith('#')) fail(o.id, l.name, m.san); } if (/^Check\b/.test(m.note) && !/[+#]/.test(m.san)) fail(o.id, l.name, m.san, 'note says check'); g.move(m.uci); }
  if (process.argv[2] === '-v') { const r = think(g, { depth: 14, ms: 900 }); console.log(((g.turn ? -1 : 1) * (r?.score ?? 0) / 100).toFixed(2).padStart(7), o.name, '|', l.name, '|', l.moves.map(m => m.san).join(' ')); }
}
if (nameOf(['d2d4', 'd7d5', 'c2c4', 'e7e6'])?.name !== 'Queen\'s Gambit Declined') fail('names'); if (nameOf(['d2d4', 'd7d5', 'c2c4'])?.id !== 'queens-gambit') fail('links');
if (!book(new Chess()).length) fail('book');
void sq; void gain;
if (bad) process.exitCode = 1; else console.log(`Lessons: ok (${LESSONS.length} lessons, ${steps} steps). Openings: ok (${OPENINGS.length} openings, ${lines} lines)`);
