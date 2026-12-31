import { installSprite, piece, KIND } from './pieces.js';
import { Chess, START, sq, sqName, pieceLetter, typeOf, K, WHITE, BLACK } from './shared/chess.js';
import { targets, sayMove, loose, cap1 } from './shared/coach.js';
import { PLAYERS } from './shared/ai.js';
import { LESSONS, PRACTICE, RACE_FEN } from './lessons.js';
import { OPENINGS, nameOf } from './openings.js';

const $ = s => document.querySelector(s), app = $('#app');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('pawnup.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('pawnup.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};
let token = store.get('token');
if (!token) { token = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); store.set('token', token); }
const prefs = Object.assign({ guide: 'full', names: true, marks: true, sound: true, look: 'auto' }, store.get('prefs', {}));
const applyLook = () => { const r = document.documentElement; if (prefs.look === 'auto') delete r.dataset.theme; else r.dataset.theme = prefs.look; document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = (prefs.look === 'auto' ? m.media.includes('dark') : prefs.look === 'dark') ? '#24152F' : '#F5CE62'; }); };
applyLook();
const setPref = (k, v) => { prefs[k] = v; store.set('prefs', prefs); if (k === 'look') applyLook(); render(); think(); };
let version = '';

/* ---------- the engine ---------- */
let worker = null, jobs = new Map(), jobId = 0;
function ask(op, pos, a, progress) {
  if (!worker) {
    worker = new Worker('/engine.js', { type: 'module' });
    worker.onmessage = e => { const j = jobs.get(e.data.id); if (!j) return; if (e.data.progress != null) return j.progress?.(e.data.progress); jobs.delete(e.data.id); j.done(e.data.out); };
    worker.onerror = () => { const old = [...jobs.values()]; jobs.clear(); worker = null; old.forEach(j => j.done(null)); toast('The guide had a problem. Reload the page if it stays quiet.'); };
  }
  return new Promise(done => { const id = ++jobId; jobs.set(id, { done, progress }); worker.postMessage({ id, op, fen: pos.fen, race: pos.race, moves: pos.moves, a }); });
}

/* ---------- connection, for games with friends ---------- */
let ws = null, ready = false, queue = [], retry = 0, V = null;
function connect() {
  if (ws && ws.readyState < 2) return;
  ready = false; const me = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onopen = () => me.send(JSON.stringify({ type: 'hello', token }));
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type === 'ready') {
      ready = true; retry = 0; document.body.classList.remove('offline'); const code = tableRoute();
      if (code && !queue.some(q => q.type === 'create' || q.type === 'join') && store.get('name')) me.send(JSON.stringify({ type: 'join', code, name: store.get('name') }));
      queue.splice(0).forEach(q => me.send(JSON.stringify(q)));
    } else if (m.type === 'state') onState(m);
    else if (m.type === 'error') { toast(m.error); if (m.of === 'move') { pend = null; render(); } if (m.of === 'join') { if (store.get('table') === tableRoute()) store.set('table', null); V = null; go(''); } }
  };
  ws.onclose = () => { if (me !== ws) return; ready = false; if (tableRoute()) { document.body.classList.add('offline'); setTimeout(connect, Math.min(8000, 600 * 2 ** retry++)); } };
}
const say = m => { if (ready && ws.readyState === 1) ws.send(JSON.stringify(m)); else { if (m.type === 'create' || m.type === 'join') queue.push(m); connect(); } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && tableRoute() && (!ws || ws.readyState > 1)) connect(); });
function onState(m) {
  const old = V; V = m; pend = null; warned = null; store.set('table', m.code);
  if (tableRoute() !== m.code) history.replaceState(null, '', '#t/' + m.code);
  if (old?.code === m.code && m.moves.length !== old.moves.length) { sel = null; if (m.moves.length > old.moves.length) { slide = m.moves.at(-1); click('move'); } }
  if (m.offer && m.offer.by !== m.you && !old?.offer) toast(m.offer.kind === 'draw' ? 'Your friend offers a draw.' : 'Your friend asks to take back a move.');
  if (!m.over || m.game !== old?.game) { if ($('#sheet').dataset.kind === 'result') closeSheet(); if (!m.over) shown = null; }
  render(); think(); finish();
}

/* ---------- routes ---------- */
const route = () => location.hash.slice(1).split('/');
const tableRoute = () => (route()[0] === 't' ? (route()[1] || '').toUpperCase() : null);
const go = h => { if (location.hash.slice(1) === h) { render(); think(); } else location.hash = h; };
addEventListener('hashchange', () => {
  closeSheet(); sel = null; pend = null; warned = null; danger = false; asked = false; const code = tableRoute();
  if (code) { if (V?.code !== code) openTable(code); } else if (V) { V = null; if (ready) say({ type: 'away' }); }
  document.body.classList.remove('offline'); render(); scrollTo(0, 0); think(); finish();
});
function openTable(code) { const j = () => say({ type: 'join', code, name: store.get('name') }); store.get('name') ? j() : nameSheet(j); }
function nameSheet(then) { sheet('<h2>What should we call you?</h2><form data-form="name"><input name="name" maxlength="18" autocomplete="given-name" aria-label="Your name" required autofocus><button class="btn main">Continue</button></form>', { lock: true }); $('#sheet').then = then; }
const named = f => (store.get('name') ? f() : nameSheet(f));

/* ---------- sound ---------- */
let ac = null;
function click(kind) {
  if (!prefs.sound || !ac) return;
  for (const [f, at] of { move: [[420, 0], [260, .02]], good: [[660, 0], [880, .1]], win: [[523, 0], [659, .12], [784, .24], [1047, .36]] }[kind] || []) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = 'triangle'; o.frequency.setValueAtTime(f, t); if (kind === 'move') o.frequency.exponentialRampToValueAtTime(f * .5, t + .06);
    g.gain.setValueAtTime(.17, t); g.gain.exponentialRampToValueAtTime(.001, t + (kind === 'move' ? .08 : .3)); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .35);
  }
}
addEventListener('pointerdown', () => { try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch { /* no audio */ } }, { passive: true });

/* ---------- the board ---------- */
// What the tapped board does depends on the page: { g, side, act(uci), tap(square) }.
let ctx = null, sel = null, slide = null, danger = false;
const MARK = { safe: 'safe', take: 'you can take this', risk: 'you would lose this piece here' };
function board(g, { flip = false, hi = [], arrows = [], stars = [], last = null, warnSq = [], live = true, names = false, showMarks = true, marked = null } = {}) {
  const from = sel != null && live ? sel : marked, ts = new Map(from != null ? targets(g, from).map(t => [t.to, t]) : []), bad = new Set(danger && ctx?.game ? attackedBy(g, ctx.side === 'w' ? BLACK : WHITE) : []);
  const H = new Set(hi.map(sq)), S = new Set(stars.map(sq)), W = new Set(warnSq), L = last ? [sq(last), sq(last.slice(2))] : [], chk = !g.race && g.king[g.turn >> 3] >= 0 && g.inCheck() ? g.king[g.turn >> 3] : -1;
  let out = '';
  for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) {
    const s = flip ? (7 - r) * 16 + 7 - f : r * 16 + f, p = g.b[s], t = ts.get(s), kind = t && (showMarks && prefs.marks ? t.kind : t.cap ? 'take' : 'plain'), n = sqName(s), ch = p && pieceLetter(p);
    const cls = ['s', ((s & 7) + (s >> 4)) & 1 ? 'l' : 'd', from === s && 'sel', H.has(s) && 'hi', L.includes(s) && 'last', chk === s && 'chk', bad.has(s) && 'bad'].filter(Boolean).join(' ');
    out += `<${live ? 'button type="button" data-act="sq"' : 'div'} class="${cls}" data-s="${n}"${live ? ` tabindex="${n === focusSq ? 0 : -1}" aria-label="${n}${p ? `, ${p & 8 ? 'black' : 'white'} ${KIND[ch.toLowerCase()]}` : ''}${t ? `, ${MARK[kind] || 'can go here'}` : ''}${S.has(s) ? ', star' : ''}${W.has(s) ? ', in danger' : ''}"` : ''}>`
      + (f === 0 ? `<i class="rk">${(s >> 4) + 1}</i>` : '') + (r === 0 ? `<i class="fl">${'abcdefgh'[s & 7]}</i>` : '')
      + (p ? piece(ch) + (prefs.names && (live || names) && typeOf(p) > 1 ? `<span class="nm ${p & 8 ? 'b' : ''}">${KIND[ch.toLowerCase()]}</span>` : '') : '')
      + (S.has(s) ? '<svg class="star" viewBox="0 0 100 100"><path d="M50 12l11 26 28 2-21 18 6 28-24-15-24 15 6-28-21-18 28-2z"/></svg>' : '')
      + (kind ? `<span class="mk ${kind}"></span>` : '') + (W.has(s) ? '<span class="al">!</span>' : '') + `</${live ? 'button' : 'div'}>`;
  }
  const xy = s => { const i = sq(s); return [((flip ? 7 - (i & 7) : i & 7) + .5) * 100, ((flip ? i >> 4 : 7 - (i >> 4)) + .5) * 100]; };
  const ar = arrows.map(([a, b, c = '']) => { const [x, y] = xy(a), [u, v] = xy(b), d = Math.hypot(u - x, v - y), k = (d - 24) / d, X = x + (u - x) * k, Y = y + (v - y) * k, ax = (u - x) / d, ay = (v - y) / d; return `<g class="ar ${c}"><path d="M${x + ax * 22} ${y + ay * 22}L${X - ax * 18} ${Y - ay * 18}"/><path class="hd" d="M${X + ax * 14} ${Y + ay * 14}L${X - ax * 24 - ay * 25} ${Y - ay * 24 + ax * 25}L${X - ax * 24 + ay * 25} ${Y - ay * 24 - ax * 25}z"/></g>`; }).join('');
  return `<div class="board${live ? '' : ' still'}${flip ? ' flip' : ''}"${live ? ' role="group" aria-label="Chess board"' : ' aria-hidden="true"'}>${out}${ar ? `<svg class="arrows" viewBox="0 0 800 800" aria-hidden="true">${ar}</svg>` : ''}</div>`;
}
let focusSq = 'e2';
const attackedBy = (g, c) => { const o = []; for (let s = 0; s < 120; s++) if (!(s & 0x88) && g.attacked(s, c)) o.push(s); return o; };
const mini = fen => board(new Chess(fen), { live: false });
const turnOf = g => (g.turn ? 'b' : 'w');

function tapSquare(n) {
  focusSq = n; if (!ctx) return; const s = sq(n), { g } = ctx;
  if (ctx.tap) return ctx.tap(n);
  if (!ctx.side || turnOf(g) !== ctx.side) return;
  const p = g.b[s], mine = p && (p & 8 ? 'b' : 'w') === ctx.side;
  if (sel != null && sel !== s) {
    const ms = g.moves().filter(m => m.from === sel && m.to === s);
    if (ms.length) { const u = g.uci(ms[0]).slice(0, 4), done = x => { sel = null; ctx.act(x); }; if (ms[0].promo && ctx.pick) return promoSheet(u, done); return done(ms[0].promo ? u + 'q' : u); }
    if (!mine) { sel = null; render(); if (p || !g.race) nope(g, s); return; }
  }
  sel = mine && sel !== s ? s : null;
  if (!mine && p) toast(`That's your opponent's ${KIND[pieceLetter(p).toLowerCase()]}.`);
  render();
}
// Say why a square isn't allowed, when the reason is the king.
let lastSel = null;
function nope(g) { if (lastSel == null || g.race) return; const m = g.pseudo().find(x => x.from === lastSel.from && x.to === lastSel.to); if (m) toast(g.inCheck() ? 'You\'re in check. That move doesn\'t fix it.' : typeOf(m.p) === K ? 'Your king would be in check there.' : 'That would leave your king in check.'); lastSel = null; }
function promoSheet(u, done) { sheet(`<h2>Your pawn made it across</h2><p>Choose what it becomes. A queen is nearly always best.</p><div class="promo">${['q', 'r', 'b', 'n'].map(c => `<button class="btn" data-act="promo" data-c="${c}">${piece(ctx.side === 'w' ? c.toUpperCase() : c)}${cap1(KIND[c])}</button>`).join('')}</div>`); $('#sheet').done = c => done(u + c); }

/* ---------- a game, against the computer or a friend ---------- */
let S = store.get('game'), pend = null, warned = null, asked = false, tip = { key: '', data: null, busy: false }, thinking = '', shown = null;
const saveGame = () => store.set('game', S);
const cur = () => (route()[0] === 'play' ? S && { ...S, kind: 'solo', side: S.me } : route()[0] === 't' && V ? { kind: 'friend', fen: START, race: false, moves: V.moves, side: V.you, over: V.over } : null);
let memo = { key: '', g: null };
function gameNow(c, extra = pend) { const key = [c.fen, c.race, ...c.moves, extra].join(); if (memo.key !== key) { const g = new Chess(c.fen, { race: c.race }); for (const u of c.moves) g.move(u); if (extra) g.move(extra); memo = { key, g }; } return memo.g; }
const guideOn = () => prefs.guide !== 'off' && !(route()[0] === 't' && V && !V.guide);
const posKey = c => [c.kind, c.fen, ...c.moves].join();

function newGame(o) { S = { fen: START, race: false, me: 'w', level: 1, moves: [], over: null, at: Date.now(), ...o }; shown = null; pend = null; warned = null; sel = null; saveGame(); go('play'); }
// Work out whatever the current position needs: the guide's advice, or the computer's move.
async function think() {
  const c = cur(); if (!c || c.over || pend || (c.kind === 'friend' && (!V.w || !V.b))) return;
  const g = gameNow(c), key = posKey(c), mine = turnOf(g) === c.side;
  if (mine) {
    if (!guideOn() || (prefs.guide === 'ask' && !asked) || tip.key === key) return;
    tip = { key, data: null, busy: true }; const data = await ask('guide', c); if (tip.key !== key) return; tip = { key, data, busy: false }; if (!sel) render(); else updateGuide();
  } else if (c.kind === 'solo' && thinking !== key) {
    thinking = key; const t = performance.now(), u = await ask('move', c, { level: S.level });
    await new Promise(r => setTimeout(r, Math.max(0, 650 - (performance.now() - t)))); thinking = '';
    if (!S || posKey({ ...S, kind: 'solo' }) !== key || S.over) return;
    if (!u) return toast('The computer couldn\'t move. Take back a move and try again.');
    S.moves.push(u); slide = u; sel = null; asked = false; settle(); click('move'); render(); think(); finish();
  }
}
function settle() { const g = gameNow({ ...S }, null); S.over = g.over(); saveGame(); }
async function playMove(u) {
  const c = cur(); if (!c || c.over) return; click('move'); pend = u; slide = u; asked = false; const key = posKey(c), best = tip.key === key ? tip.data?.s : null;
  render();
  if (prefs.guide === 'full' && guideOn() && best?.uci !== u) {
    const w = await ask('judge', c, { u, best: best?.score }); const now = cur(); if (pend !== u || !now || posKey(now) !== key) return;
    if (w) { warned = w; return render(); }
  }
  commit();
}
function commit() {
  const c = cur(), u = pend; if (!u || !c) return; warned = null;
  if (c.kind === 'friend') { say({ type: 'move', u, n: V.moves.length }); return render(); }
  pend = null; S.moves.push(u); settle(); render(); think(); finish();
}
function keepPast() { const c = cur(); if (!c?.over || c.race || c.moves.length < 6) return; past = { fen: c.fen, race: c.race, moves: [...c.moves], me: c.side, over: c.over, foe: who(c), table: c.kind === 'friend' ? V.code : null }; store.set('past', past); }
const OVER = { checkmate: 'Checkmate', stalemate: 'Stalemate', material: 'Not enough pieces', fifty: 'Fifty quiet moves', repetition: 'The same position three times', race: 'Pawn home', stuck: 'No moves left', resign: 'Resigned', agreed: 'Agreed' };
function finish() { const c = cur(); if (!c?.over) return; const key = posKey(c) + (V?.game || ''); if (shown === key) return; shown = key; keepPast(); if (c.over.result === c.side) click('win'); setTimeout(() => { if (cur()?.over && shown === key) sheet(resultHtml(), { kind: 'result' }); }, 900); }
function resultHtml() {
  const c = cur(), o = c.over, won = o.result === c.side, them = c.kind === 'solo' ? PLAYERS[S.level - 1].name : V[c.side === 'w' ? 'b' : 'w']?.name || 'Your friend';
  const why = { checkmate: won ? 'Their king is under attack and has nowhere to go.' : 'Your king was under attack with no way out. Look back at the moments that led here.', stalemate: 'The player to move isn\'t in check but has no legal move, so nobody wins.', material: 'Neither side has enough pieces left to give checkmate.', fifty: 'Fifty moves each went by with no capture and no pawn move.', repetition: 'The same position came up three times.', race: won ? 'Your pawn got across first.' : 'Their pawn got across first.', stuck: 'Every pawn is blocked, so nobody wins.', resign: won ? `${esc(them)} gave up the game.` : 'You gave up the game.', agreed: 'You both agreed to a draw.' }[o.why];
  return `<h2 class="${won ? 'win' : ''}">${o.result === 'draw' ? 'It\'s a draw' : won ? 'You win!' : `${esc(them)} wins`}</h2><p><b>${OVER[o.why]}.</b> ${why}</p>
    <div class="btns">${!c.race && c.moves.length > 5 ? `<button class="btn ${won ? '' : 'main'}" data-act="review">See the game recap</button>` : ''}<button class="btn ${won || c.race ? 'main' : ''}" data-act="${c.kind === 'solo' ? 'rematch' : 'again'}">Play again</button>${c.kind === 'solo' && won && S.level < 5 && S.fen === START ? `<button class="btn" data-act="harder">Try ${PLAYERS[S.level].name} next</button>` : ''}<button class="btn" data-act="close">Look at the board</button></div>`;
}

const HOW = {
  p: 'Moves straight ahead, one square, or two on its first move. Takes one step on the slant.', n: 'Moves in an L: two squares and then one to the side. It jumps over other pieces.', b: 'Moves on the slant, as far as it likes.',
  r: 'Moves in straight lines, as far as it likes.', q: 'Moves straight or on the slant, as far as she likes.', k: 'Moves one square in any direction, but never into danger.',
};
const key3 = kinds => `<ul class="key">${kinds.has('safe') ? '<li><span class="mk safe"></span>Safe</li>' : ''}${kinds.has('take') ? '<li><span class="mk take"></span>You can take</li>' : ''}${kinds.has('risk') ? '<li><span class="mk risk"></span>You\'d lose it there</li>' : ''}${kinds.has('plain') ? '<li><span class="mk plain"></span>Can go here</li>' : ''}</ul>`;
const who = c => (c.kind === 'solo' ? PLAYERS[S.level - 1].name : V[c.side === 'w' ? 'b' : 'w']?.name || 'Your friend');
function lastWords(c) {
  if (!c.moves.length) return ''; const g = new Chess(c.fen, { race: c.race }); for (const u of c.moves.slice(0, -1)) g.move(u);
  if (turnOf(g) === c.side) return ''; const t = sayMove(g, g.find(c.moves.at(-1)));
  return `${esc(who(c))}: ${t}.`;
}
function guideHtml(c, g) {
  const st = (t, p = '', b = '') => `<div class="say"><p class="st">${t}</p>${p ? `<p>${p}</p>` : ''}</div>${b ? `<div class="btns">${b}</div>` : ''}`;
  if (c.over) return st(c.over.result === 'draw' ? 'It\'s a draw' : c.over.result === c.side ? 'You win!' : `${esc(who(c))} wins`, `${OVER[c.over.why]}.`, `${!c.race && c.moves.length > 5 ? '<button class="btn main" data-act="review">Game recap</button>' : ''}<button class="btn" data-act="${c.kind === 'solo' ? 'rematch' : 'again'}">Play again</button>`);
  if (c.kind === 'friend' && V.offer) return V.offer.by === c.side ? st('Waiting for an answer', V.offer.kind === 'draw' ? 'You offered a draw.' : 'You asked to take back a move.') : st(V.offer.kind === 'draw' ? `${esc(who(c))} offers a draw` : `${esc(who(c))} wants to take back a move`, V.offer.kind === 'draw' ? 'If you accept, the game ends and nobody wins.' : '', '<button class="btn main" data-act="yes">Accept</button><button class="btn" data-act="no">No thanks</button>');
  if (warned) return st('Wait a moment', esc(warned.text), '<button class="btn main" data-act="unplay">Take it back</button><button class="btn" data-act="keep">Keep my move</button>');
  if (pend) return st(prefs.guide === 'full' && guideOn() ? 'Checking your move' : 'Sending your move');
  if (turnOf(g) !== c.side) return st(c.kind === 'solo' ? `${esc(who(c))} is thinking` : V[c.side === 'w' ? 'b' : 'w']?.online ? `${esc(who(c))}'s turn` : `${esc(who(c))} is away`, c.kind === 'friend' && !V[c.side === 'w' ? 'b' : 'w']?.online ? 'The game will wait.' : '');
  if (sel != null) { const l = pieceLetter(g.b[sel]).toLowerCase(), ts = targets(g, sel); return st(`${cap1(KIND[l])} on ${sqName(sel)}`, HOW[l] + (ts.length ? '' : ' It has nowhere to go right now.')) + key3(new Set(ts.map(t => (prefs.marks ? t.kind : t.cap ? 'take' : 'plain')))); }
  const last = lastWords(c), check = !g.race && g.inCheck();
  if (!guideOn()) return st(check ? 'You\'re in check' : 'Your turn', last);
  if (prefs.guide === 'ask' && !asked) return st(check ? 'You\'re in check' : 'Your turn', last, '<button class="btn" data-act="ask">Ask the guide</button>');
  const d = tip.key === posKey(c) ? tip.data : null;
  if (!d) return st(check ? 'You\'re in check' : 'Your turn', `${last}${tip.busy ? ' <span class="wait">The guide is looking.</span>' : ''}`);
  return st(check ? 'You\'re in check' : d.mate ? 'Watch out for checkmate' : d.danger.length ? 'Something is in danger' : 'Your turn', `${last ? last + ' ' : ''}${esc(d.text)}`) .replace('</div>', d.s ? `<p class="try"><b>Try ${esc(d.s.say)}.</b> ${esc(d.s.why)}</p></div>` : '</div>') + (d.s ? '<div class="btns"><button class="btn" data-act="playtip">Play it for me</button></div>' : '');
}
const updateGuide = () => { const el = $('.guide'), c = cur(); if (el && c) el.innerHTML = guideHtml(c, gameNow(c)); };
function taken(c, color) { // pieces of `color` that have left the board, and who is ahead
  const g = gameNow(c), V9 = { p: 1, n: 3, b: 3, r: 5, q: 9 }, caps = g.stack.map(s => s.m.cap).filter(p => p && (p & 8 ? 'b' : 'w') === color).map(p => pieceLetter(p)).sort((a, b) => V9[b.toLowerCase()] - V9[a.toLowerCase()]);
  let bal = 0; for (let s = 0; s < 120; s++) if (!(s & 0x88) && g.b[s]) { const l = pieceLetter(g.b[s]).toLowerCase(); bal += ((g.b[s] & 8 ? 'b' : 'w') === color ? -1 : 1) * (V9[l] || 0); }
  return { caps, ahead: bal };
}
function movesHtml(c) {
  const g = new Chess(c.fen, { race: c.race }), first = turnOf(g) === 'b' ? 1 : 0, a = []; for (const u of c.moves) { const m = g.find(u); a.push(g.san(m)); g.make(m); } if (first) a.unshift('…');
  let o = ''; for (let i = 0; i < a.length; i += 2) o += `<li><span>${i / 2 + 1}</span><b>${a[i]}</b><b>${a[i + 1] || ''}</b></li>`; return o ? `<ol class="moves">${o}</ol>` : '<p class="rule">No moves yet.</p>';
}
function strip(c, color, name, note) { const t = taken(c, color === 'w' ? 'b' : 'w'), g = gameNow(c); return `<div class="strip ${!c.over && turnOf(g) === color ? 'on' : ''}"><i class="chip ${color}"></i><b>${esc(name)}</b><span class="note">${note}</span><span class="caps">${t.caps.map(x => piece(x)).join('')}${t.ahead > 0 && t.caps.length && !c.race ? `<em>+${t.ahead}</em>` : ''}</span></div>`; }
function game() {
  const c = cur(), g = gameNow(c), them = c.side === 'w' ? 'b' : 'w', mine = turnOf(g) === c.side && !pend && !c.over, d = mine && tip.key === posKey(c) && (prefs.guide === 'full' || asked) && guideOn() ? tip.data : null;
  ctx = { g, side: pend || c.over ? null : c.side, act: playMove, pick: true, game: true }; if (danger) ctx.side = c.side;
  const op = c.fen === START && !c.race ? nameOf(c.moves) : null, arrows = warned?.uci ? [[warned.uci.slice(0, 2), warned.uci.slice(2, 4), 'red']] : d && sel == null ? [...(d.check ? d.by.map(s => [sqName(s), sqName(g.king[g.turn >> 3]), 'red']) : d.danger.length && d.by.length ? [[sqName(d.by[0]), sqName(d.danger[0]), 'red']] : []), ...(d.s ? [[d.s.uci.slice(0, 2), d.s.uci.slice(2, 4)]] : [])] : [];
  if (pend || c.over) ctx.side = danger ? ctx.side : null;
  const prac = c.kind === 'solo' && S.title;
  return `<div class="table"><div class="bar"><button class="btn ghosty" data-act="menu">Menu</button><span class="title">${op ? (op.id ? `<a href="#openings/${op.id}">${esc(op.name)}</a>` : esc(op.name)) : prac ? esc(prac) : ''}</span><a class="btn ghosty" href="#">Home</a></div>
    <div class="mat">${strip(c, them, who(c), c.kind === 'solo' ? 'Computer' : V[them]?.online ? '' : 'Away')}
    ${board(g, { flip: c.side === 'b', last: pend || c.moves.at(-1), arrows, warnSq: d ? d.danger : warned?.uci ? [sq(warned.uci.slice(2, 4))] : [] })}
    ${strip(c, c.side, c.kind === 'solo' ? 'You' : V[c.side]?.name || 'You', '')}</div>
    <div class="desk"><section class="guide" aria-live="polite">${guideHtml(c, g)}</section>
    <div class="tools"><button class="btn small" data-act="undo" ${c.moves.length && !(c.kind === 'friend' && c.over) ? '' : 'disabled'}>Take back</button><button class="btn small" data-act="danger" aria-pressed="${danger}">Their reach</button><button class="btn small nar" data-act="moves">Moves</button></div>
    <section class="log"><h2>Moves</h2>${movesHtml(c)}</section></div></div>`;
}
function lobby() {
  const link = `${location.origin}/#t/${V.code}`;
  return `<div class="page lobby"><nav class="top"><a class="btn ghosty" href="#">Home</a></nav><h1>Waiting for your friend</h1><p class="lead">Send them the link, or have them enter this code. You'll play ${V.you === 'w' ? 'White and go first' : 'Black'}.</p><p class="code">${V.code}</p><p class="rule">${esc(link)}</p><div class="btns"><button class="btn main" data-act="share">Send the link</button><button class="btn" data-act="leave">Cancel the game</button></div></div>`;
}

/* ---------- home ---------- */
const HERO = 'prnbqk'; let hero = 0;
const doneL = () => store.get('lessons', []).filter(id => LESSONS.some(l => l.id === id));
function home() {
  const done = doneL(), basics = LESSONS.filter(l => l.part === 'The basics'), nb = basics.filter(l => done.includes(l.id)).length, next = LESSONS.findIndex(l => !done.includes(l.id)), live = S && !S.over && S.moves.length, t = store.get('table');
  const all = done.length === LESSONS.length, begun = nb > 0, ln = store.get('lines', []).length, tot = OPENINGS.reduce((n, o) => n + o.lines.length, 0);
  return `<div class="home"><header class="hero"><h1>Pawn Up</h1><p>Learn chess one clear step at a time.</p>
    <div class="parade">${[...HERO].map((c, i) => `<button type="button" class="${hero === i ? 'up' : ''}" data-act="meet" data-i="${i}" aria-pressed="${hero === i}" aria-label="${KIND[c]}"><span></span><span></span>${piece(c.toUpperCase())}</button>`).join('')}</div>
    <p class="meet" role="status"><b>${cap1(KIND[HERO[hero]])}.</b> ${HOW[HERO[hero]]}</p></header>
    <div class="home-main">${live ? '<a class="btn main wide" href="#play">Go back to your game</a>' : ''}${t ? `<a class="btn wide" href="#t/${t}">Game with a friend, ${esc(t)}</a>` : ''}
      <div class="choice"><div><h2>Learn from zero</h2><p>${all ? 'All done. Look back over any lesson.' : begun ? `${done.length} of ${LESSONS.length} lessons finished.` : `${basics.length} short lessons on a real board, then a few more when you're ready.`}</p></div><a class="btn ${live || all ? '' : 'main'}" href="#learn/${LESSONS[Math.max(0, next)].id}">${all ? 'Review' : done.length ? 'Continue' : 'Start here'}</a></div>
      <div class="choice"><div><h2>Play the computer</h2><p>Five opponents, from gentle to tough, with a guide beside you.</p></div><button class="btn ${!live && all ? 'main' : ''}" data-act="setup">Play</button></div>
      ${past?.over && past.moves?.length ? `<div class="choice"><div><h2>Your last game</h2><p>Against ${esc(past.foe || 'a friend')}. See which moves would have been better.</p></div><button class="btn" data-act="lastgame">Recap</button></div>` : ''}
      <div class="choice"><div><h2>Practice</h2><p>Small games with fewer pieces, and endings to finish.</p></div><a class="btn" href="#practice">Practice</a></div>
      <div class="choice"><div><h2>Openings</h2><p>Know the basics already? Learn the Queen's Gambit, the Sicilian and more, move by move.${ln ? ` ${ln} of ${tot} lines learned.` : ''}</p></div><a class="btn" href="#openings">Explore</a></div>
      <div class="choice col"><div><h2>Play a friend</h2><p>Each of you on your own phone or computer. No clock.</p></div><div class="friends"><button class="btn" data-act="host">Start a game</button><form data-form="join"><input name="code" maxlength="4" placeholder="Code" aria-label="Game code" autocapitalize="characters" autocomplete="off" required><button class="btn">Join</button></form></div></div>
      <p class="links"><button class="link" data-act="settings">Settings</button>${version ? `<span class="ver">Version ${version}</span>` : ''}</p></div></div>`;
}

/* ---------- lessons ---------- */
let lesson = null;
function startStep(i, s) {
  const st = LESSONS[i].steps[s]; lesson = { i, s, done: null, msg: '', pick: [], g: st.fen ? new Chess(st.fen === 'start' ? START : st.fen) : null, left: [...(st.task?.stars || [])], n: 0, at: 0, last: null };
  sel = null; if (st.end) markLesson(i);
}
const markLesson = i => store.set('lessons', [...new Set([...doneL(), LESSONS[i].id])]);
function solved(ok, msg) { lesson.done = ok; lesson.msg = msg; if (ok) click('good'); }
function lessonMove(u) {
  const L = lesson, st = LESSONS[L.i].steps[L.s], t = st.task, m = L.g.find(u), us = L.g.turn; L.msg = ''; L.done = null; click('move');
  if (t.k === 'stars') {
    L.g.make(m); L.g.turn = us; L.g.ep = -1; L.g = new Chess(L.g.fen()); L.n++; L.last = u; slide = u; L.left = L.left.filter(x => x !== u.slice(2, 4));
    if (!L.left.length) solved(true, `${t.yes}${L.n > t.par ? ` You used ${L.n} moves. It can be done in ${t.par}.` : ''}`); else sel = sq(u.slice(2, 4)); return render();
  }
  if (t.k === 'seq') {
    if (u !== t.moves[L.at]) { L.done = false; L.msg = 'Good idea, but this time follow the plan above.'; return render(); }
    L.g.make(m); L.last = u; slide = u; L.at++; render();
    if (L.at >= t.moves.length) { solved(true, t.yes); return render(); }
    return setTimeout(() => { if (lesson !== L) return; const r = t.moves[L.at]; L.g.move(r); L.at++; L.last = r; slide = r; click('move'); render(); }, 600);
  }
  L.g.make(m); const o = L.g.over(), ok = t.ok === 'mate' ? o?.why === 'checkmate' : t.ok === 'safe' ? !o && !loose(L.g, us).length : t.ok.includes(u); L.last = u; slide = u;
  if (ok) { solved(true, t.yes); return render(); }
  L.done = false; L.msg = o?.why === 'stalemate' ? 'That\'s stalemate, a draw. Black isn\'t in check but can\'t move.' : t.no; L.wait = true; render();
  setTimeout(() => { if (lesson !== L || L.done) return; L.g.undo(); L.last = null; L.wait = false; render(); }, 1100);
}
function lessonTap(n) { const L = lesson, t = LESSONS[L.i].steps[L.s].task; if (L.done) return; L.pick = [n]; solved(t.ok.includes(n), t.ok.includes(n) ? t.yes : t.no); render(); }
function learn() {
  const i = Math.max(0, LESSONS.findIndex(l => l.id === route()[1])); if (lesson?.i !== i) startStep(i, 0);
  const L = LESSONS[i], st = L.steps[lesson.s], t = st.task, done = doneL(), lastStep = lesson.s === L.steps.length - 1, movable = t && ['move', 'seq', 'stars'].includes(t.k) && !lesson.done && !lesson.wait && !(t.k === 'seq' && lesson.at % 2);
  ctx = lesson.g && { g: lesson.g, side: movable ? turnOf(lesson.g) : null, act: lessonMove, tap: t?.k === 'tap' ? lessonTap : null };
  const q = t && (t.k === 'seq' ? (lesson.done ? '' : t.say[lesson.at >> 1]) : t.q), bd = lesson.g && board(lesson.g, { flip: st.side === 'b', hi: [...(st.hi || []), ...(t?.k === 'tap' ? lesson.pick : [])], arrows: lesson.last || lesson.done ? [] : st.arrows || [], stars: lesson.left, last: lesson.last, showMarks: t?.k !== 'stars', marked: st.select && !lesson.done ? sq(st.select) : null });
  return `<div class="page learn"><nav class="top"><a class="btn ghosty" href="#">Home</a><button class="btn ghosty" data-act="lessons">All lessons</button></nav>
    <article class="${bd ? 'split' : ''}">${bd ? `<div class="mat">${bd}</div>` : ''}<div class="text"><p class="kicker">${esc(L.title)}, step ${lesson.s + 1} of ${L.steps.length}</p><h1>${esc(st.h)}</h1><p class="lead">${esc(st.p)}</p>
      ${st.list ? `<dl class="secs">${st.list.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>` : ''}
      ${q ? `<p class="q">${esc(q)}</p>` : ''}${st.select ? key3(new Set(['safe', 'risk'])) : ''}
      ${t?.k === 'choice' ? `<div class="rows">${t.choices.map((x, n) => `<button type="button" class="row-opt ${lesson.pick[0] === n ? (n === t.ok ? 'right' : 'wrong') : ''}" data-act="answer" data-n="${n}">${esc(x)}</button>`).join('')}</div>` : ''}
      ${t ? `<p class="fb ${lesson.done ? 'good' : 'no'}" role="status">${esc(lesson.msg)}</p>` : ''}${t?.k === 'stars' && lesson.n && !lesson.done ? '<button class="link" data-act="restep">Start over</button>' : ''}
      ${st.link && (!t || lesson.done) ? `<a class="btn" href="#${st.link[1]}">${esc(st.link[0])}</a>` : ''}
      <div class="nav"><button class="btn" data-act="back" ${i === 0 && lesson.s === 0 ? 'disabled' : ''}>Back</button>${st.end ? '<button class="btn main" data-act="first">Play Pip</button>' : `<button class="btn main" data-act="next" ${t && !lesson.done ? 'disabled' : ''}>${lastStep ? (i === LESSONS.length - 1 ? 'Finish' : 'Next lesson') : 'Next'}</button>`}</div></div></article></div>`;
}
const parts = list => [...new Set(list.map(x => x.part || x.level))];
const lessonsHtml = () => `<h2>Lessons</h2>${parts(LESSONS).map(p => `<h3>${p}</h3><ol class="plist">${LESSONS.filter(l => l.part === p).map(l => `<li><a href="#learn/${l.id}"><b>${esc(l.title)}</b><span>${doneL().includes(l.id) ? '<i class="tick">Done</i>' : `${l.steps.length} steps`}</span></a></li>`).join('')}</ol>`).join('')}`;

/* ---------- practice ---------- */
const practice = () => { ctx = null; return `<div class="page"><nav class="top"><a class="btn ghosty" href="#">Home</a></nav><h1>Practice</h1>${parts(PRACTICE).map(p => `<h2 class="group">${p}</h2><div class="cards">${PRACTICE.filter(x => x.part === p).map(x => `<button class="card" data-act="practice" data-id="${x.id}">${mini(x.race ? RACE_FEN : x.fen)}<span><b>${esc(x.title)}</b>${esc(x.about)}</span></button>`).join('')}</div>`).join('')}</div>`; };

/* ---------- openings ---------- */
let walk = null;
const lineKey = (o, l) => `${o.id}/${l.id}`;
const upTo = (l, n) => { const g = new Chess(); for (const m of l.moves.slice(0, n)) g.move(m.uci); return g; };
const thumbs = {};
const thumb = o => (thumbs[o.id] ||= board(upTo(o.lines[0], o.id === 'traps' ? 12 : Math.max(...(o.moves.match(/\d+\./g) || ['3.']).map(parseFloat)) * 2 - (/\d+\. \S+$/.test(o.moves) ? 1 : 0)), { live: false, flip: o.side === 'b' }));
function openings() {
  const [, id, li, mode] = route(), o = OPENINGS.find(x => x.id === id), done = store.get('lines', []);
  if (!o) { ctx = null; return `<div class="page"><nav class="top"><a class="btn ghosty" href="#">Home</a></nav><h1>Openings</h1><p class="lead">An opening is a set of good first moves with a plan behind them. Pick one, see why each move is played, then try it from memory. New to short names like Nf3? <a href="#learn/notation">Learn to read them</a>.</p>${parts(OPENINGS).map(p => `<h2 class="group">${p}</h2><div class="cards">${OPENINGS.filter(x => x.level === p).map(x => `<a class="card" href="#openings/${x.id}">${thumb(x)}<span><b>${esc(x.name)}</b><em>${esc(x.id === 'traps' ? x.moves : `${x.moves}, for ${x.side === 'w' ? 'White' : 'Black'}`)}</em>${esc(x.idea.split('. ')[0].replace(/\.$/, ''))}.${x.lines.every(l => done.includes(lineKey(x, l))) ? ' <i class="tick">Learned</i>' : ''}</span></a>`).join('')}</div>`).join('')}</div>`; }
  const l = o.lines[+li];
  if (!l || li === undefined) { ctx = null; return `<div class="page"><nav class="top"><a class="btn ghosty" href="#openings">Openings</a></nav><div class="opening"><div class="mat">${thumb(o)}</div><div><h1>${esc(o.name)}</h1><p class="rule">${esc(o.moves)}${o.id === 'traps' ? '' : `. You play ${o.side === 'w' ? 'White' : 'Black'}.`}</p><p class="lead">${esc(o.idea)}</p><h2 class="group">Your plan</h2><ul class="plan">${o.plan.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></div>
    <h2 class="group">${o.lines.length > 1 ? 'Ways it can go' : 'How it goes'}</h2><div class="lines">${o.lines.map(x => `<div class="lineopt"><div><b>${esc(x.name)}</b> ${done.includes(lineKey(o, x)) ? '<i class="tick">Learned</i>' : ''}<p class="rule">${numbered(x)}</p></div><div class="btns"><a class="btn main" href="#openings/${o.id}/${x.id}/walk">Walk through</a><a class="btn" href="#openings/${o.id}/${x.id}/try">Try from memory</a></div></div>`).join('')}</div></div>`; }
  const key = [id, li, mode].join('/'); if (walk?.key !== key) { walk = { key, n: 0, msg: '', done: false, hint: 0, slips: 0 }; sel = null; if (mode === 'try' && l.side === 'b') autoReply(l); }
  const g = upTo(l, walk.n), end = walk.n >= l.moves.length, prev = l.moves[walk.n - 1], trying = mode === 'try', mine = turnOf(g) === l.side, nx = l.moves[walk.n];
  ctx = { g, side: trying ? (mine && !end ? l.side : null) : null, act: u => tryLine(o, l, u) };
  const say2 = trying ? (end ? 'You know this one.' : walk.msg || (mine ? (walk.n < 2 ? `Your move. You play ${l.side === 'w' ? 'White' : 'Black'}.` : prev?.note && turnOf(g) === l.side ? `Black played ${prev.san}.`.replace('Black', l.side === 'w' ? 'Black' : 'White') + ' Your move.' : 'Your move.') : 'Good.')) : walk.n ? prev.note || `${turnOf(g) === 'b' ? 'White' : 'Black'} plays ${prev.san}.` : 'Press Next to play the first move. Each one comes with the reason behind it.';
  const speech = walk.n && !trying ? (() => { const p = upTo(l, walk.n - 1); return cap1(sayMove(p, p.find(prev.uci))); })() : '';
  return `<div class="page learn"><nav class="top"><a class="btn ghosty" href="#openings/${o.id}">Back</a><span>${esc(o.name)}</span></nav><article class="split"><div class="mat">${board(g, { flip: l.side === 'b', last: prev?.uci, arrows: trying && walk.hint && nx ? [[nx.uci.slice(0, 2), nx.uci.slice(2, 4)]] : [], showMarks: false })}</div>
    <div class="text"><p class="kicker">${trying ? 'From memory' : 'Walk through'}, ${esc(l.name)}</p><h1>${end ? (trying ? 'You\'ve got it' : 'That\'s the line') : walk.n && !trying ? esc(speech) : trying ? 'What comes next?' : esc(l.name)}</h1><p class="lead" role="status">${esc(say2)}</p>${end ? `<p class="lead">${esc(l.end)}</p>` : ''}
    <p class="linemoves">${l.moves.map((m, i) => (trying && i >= walk.n ? '' : `${i % 2 ? '' : `<span>${i / 2 + 1}.</span> `}<${trying ? 'b' : 'button data-act="jump"'} data-n="${i + 1}" class="${i + 1 === walk.n ? 'on' : ''}">${m.san}</${trying ? 'b' : 'button'}> `)).join('')}</p>
    ${end ? `<div class="btns">${trying ? '' : `<a class="btn main" href="#openings/${o.id}/${l.id}/try">Try from memory</a>`}${g.over() ? '' : `<button class="btn ${trying ? 'main' : ''}" data-act="playon">Play on from here</button>`}</div>` : ''}
    <div class="nav">${trying ? `<button class="btn" data-act="rewalk">Start over</button>${end ? `<a class="btn" href="#openings/${o.id}">Done</a>` : `<button class="btn" data-act="hint" ${mine ? '' : 'disabled'}>Show me</button>`}` : `<button class="btn" data-act="wback" ${walk.n ? '' : 'disabled'}>Back</button>${end ? `<a class="btn" href="#openings/${o.id}">Done</a>` : '<button class="btn main" data-act="wnext">Next</button>'}`}</div></div></article></div>`;
}
const numbered = l => l.moves.map((m, i) => (i % 2 ? '' : `${i / 2 + 1}. `) + m.san).join(' ');
function autoReply(l) { const w = walk; setTimeout(() => { if (walk !== w || w.n >= l.moves.length) return; slide = l.moves[w.n].uci; w.n++; click('move'); if (w.n >= l.moves.length) learned(l); render(); }, 650); }
const learned = l => { const o = OPENINGS.find(x => x.lines.includes(l)); if (walk.slips < 1) store.set('lines', [...new Set([...store.get('lines', []), lineKey(o, l)])]); else walk.again = true; click('good'); };
function tryLine(o, l, u) {
  const m = l.moves[walk.n]; if (u !== m.uci) { walk.slips++; walk.msg = m.note && walk.n > 1 ? `Not in this line. A clue: ${m.note.replace(/^./, c => c.toLowerCase())}` : 'Not in this line. Press Show me if you\'d like to see it.'; return render(); }
  if (walk.hint) walk.slips++; walk.msg = ''; walk.hint = 0; slide = u; walk.n++; click('move'); if (walk.n >= l.moves.length) learned(l); else autoReply(l); render();
}

/* ---------- the recap after a game ---------- */
// view: 'all' (the whole game), 'one' (your move beside the better one) or 'quiz' (find it yourself)
let review = null, past = store.get('past');
const SIZE = ['', 'Small slip', 'Mistake', 'Turning point'];
function startReview() {
  const c = past, key = posKey({ ...c, kind: 'r' }); if (review?.key === key) return;
  const mine = review = { key, p: 0, data: null, view: 'all', i: 0, at: c.moves.length, step: 0, tried: null }, kept = store.get('recap');
  if (kept?.key === key) { mine.data = kept.data; return; }
  ask('review', c, { side: c.me === 'w' ? 0 : 8 }, p => { mine.p = p; const b = $('.meter i'); if (b) b.style.width = p * 100 + '%'; }).then(d => { mine.data = d || { failed: true }; if (d) store.set('recap', { key, data: d }); if (review === mine && route()[0] === 'review') render(); });
}
const pastAt = n => { const g = new Chess(past.fen, { race: past.race }); for (const u of past.moves.slice(0, n)) g.move(u); return g; };
// Who was ahead through the game, as a line you can tap.
function graph(d) {
  const n = past.moves.length, X = p => 12 + p / n * 576, Y = s => 60 - Math.tanh(s / 450) * 46, pts = d.scores.map(o => `${X(o.ply).toFixed(1)} ${Y(o.s).toFixed(1)}`), at = p => d.scores.find(o => o.ply === p)?.s ?? 0;
  return `<figure class="graph"><figcaption>Who was ahead</figcaption><div><svg viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true"><path class="mid" d="M0 60H600"/><path class="cv" d="M${pts.join('L')}"/></svg>${d.moments.map((m, i) => `<button type="button" data-act="ropen" data-i="${i}" class="dot b${m.big}" style="left:${X(m.ply) / 6}%;top:${Y(at(m.ply)) / 1.2}%" aria-label="Move ${m.no}, ${SIZE[m.big].toLowerCase()}"></button>`).join('')}<span class="up">You</span><span class="dn">${esc(past.foe || 'Opponent')}</span></div></figure>`;
}
function recapAll(r, back) {
  const d = r.data, ms = d.moments, g = pastAt(r.at), side = past.me, last = past.moves[r.at - 1], n = past.moves.length, here = ms.findIndex(m => m.ply === r.at - 1), o = past.over;
  const b4 = r.at ? pastAt(r.at - 1) : null, mineLast = b4 && turnOf(b4) === side, words = b4 ? `${Math.ceil((r.at + (new Chess(past.fen).turn ? 1 : 0)) / 2)}. ${mineLast ? 'You' : past.foe || 'Opponent'}: ${sayMove(b4, b4.find(last))}.` : 'The start of the game.';
  return `<div class="page learn recap whole">${back}<article class="split"><div class="side"><div class="mat">${board(g, { flip: side === 'b', last, live: false, names: true })}</div><div class="steps"><button class="btn small" data-act="rat" data-n="0" aria-label="To the start" ${r.at ? '' : 'disabled'}>Start</button><button class="btn small" data-act="rat" data-n="${r.at - 1}" ${r.at ? '' : 'disabled'}>Back</button><button class="btn small" data-act="rat" data-n="${r.at + 1}" ${r.at < n ? '' : 'disabled'}>Forward</button><button class="btn small" data-act="rat" data-n="${n}" ${r.at < n ? '' : 'disabled'}>End</button></div><p class="now" role="status">${esc(words)}${here >= 0 ? ` <button class="link" data-act="ropen" data-i="${here}">See the better move</button>` : ''}</p></div>
    <div class="text sum"><h1>${o ? (o.result === 'draw' ? 'It was a draw' : o.result === side ? 'You won this one' : `${esc(past.foe || 'Your opponent')} won this one`) : 'Your game'}</h1>
    <p class="lead">${d.good} of your ${d.total} moves were good. ${ms.length ? `${ms.length === 1 ? 'There was one point' : `There were ${ms.length} points`} where another move was clearly better.` : 'There was no point where another move was clearly better. Try a tougher opponent.'}</p>
    ${ms.length ? '<div class="btns"><button class="btn main" data-act="ropen" data-i="0">Show me the better moves</button><button class="btn" data-act="rquiz">Quiz me instead</button></div>' : ''}</div>
    <div class="text more">${d.scores.length > 2 ? graph(d) : ''}
    ${ms.length ? `<ol class="mlist">${ms.map((m, i) => `<li><button type="button" data-act="ropen" data-i="${i}"><span class="mv">Move ${m.no}<i class="b${m.big}">${SIZE[m.big]}</i></span><span>You played ${esc(m.playedSay)}.</span><b>Better: ${esc(m.bestSay)}.</b></button></li>`).join('')}</ol>` : ''}
    ${d.nice?.length ? `<h2 class="group">Good moves you found</h2><ul class="plan">${d.nice.map(m => `<li>Move ${m.no}, ${esc(m.say)}. ${esc(m.why)}</li>`).join('')}</ul>` : ''}
    <div class="nav">${past.table ? `<a class="btn" href="#t/${esc(past.table)}">Back to your game</a>` : `<button class="btn ${ms.length ? '' : 'main'}" data-act="setup">Play again</button>`}</div></div></article></div>`;
}
function recapOne(r, back) {
  const ms = r.data.moments, m = ms[r.i], g = new Chess(m.fen), side = turnOf(g), k = r.step, L = m.line; for (const x of L.slice(0, k)) g.move(x.u);
  const foe = past.foe || 'your opponent', last = r.i === ms.length - 1;
  return `<div class="page learn recap">${back}<article class="split"><div class="side"><div class="mat">${board(g, { flip: side === 'b', live: false, names: true, last: k ? L[k - 1].u : m.ply ? past.moves[m.ply - 1] : null, arrows: k ? [] : [[m.played.slice(0, 2), m.played.slice(2, 4), 'red'], [m.best.slice(0, 2), m.best.slice(2, 4)]] })}</div>
    ${k ? `<div class="steps"><button class="btn small" data-act="rstep" data-n="0">Back to your move</button><button class="btn small" data-act="rstep" data-n="${k + 1}" ${k < L.length ? '' : 'disabled'}>Next move</button></div><p class="now" role="status">${k % 2 ? 'You' : esc(cap1(foe))}: ${esc(L[k - 1].say)}.${k === L.length ? ' That\'s as far as this goes.' : ''}</p>` : `<div class="steps"><button class="btn small" data-act="rstep" data-n="1">Play the better move</button></div>`}</div>
    <div class="text"><p class="kicker">Move ${m.no}, ${r.i + 1} of ${ms.length}</p><h1>${SIZE[m.big]}</h1>
    <div class="cmp was"><h2><i class="ln-r"></i>You played ${esc(m.playedSay)}</h2><p>${esc(m.cost)}</p></div>
    <div class="cmp better"><h2><i class="ln-g"></i>Better was ${esc(m.bestSay)}</h2><p>${esc(m.why)}</p></div>
    <div class="nav">${r.i ? '<button class="btn" data-act="rback">Back</button>' : '<span></span>'}<button class="btn main" data-act="rnext">${last ? 'Whole game' : 'Next one'}</button></div></div></article></div>`;
}
function recapQuiz(r, back) {
  const ms = r.data.moments, m = ms[r.i], g = new Chess(m.fen), side = turnOf(g), t = r.tried, last = r.i === ms.length - 1; if (t?.u) g.move(t.u);
  ctx = { g, side: t ? null : side, act: async u => { r.tried = { u, busy: true }; slide = u; click('move'); render(); const d = await ask('better', { fen: m.fen, race: false, moves: [] }, { u, best: m.best }); if (r.tried?.u !== u) return; r.tried = { u, d }; if (d?.ok) click('good'); if (route()[0] === 'review') render(); } };
  const text = !t ? `You played ${m.playedSay}. ${m.cost}` : t.show ? `${cap1(m.bestSay)}. ${m.why}` : t.busy ? 'Checking.' : !t.d ? 'That couldn\'t be checked. Try again.' : t.d.ok ? `Yes, ${t.d.say}. ${t.d.why}` : `${cap1(t.d.say)} isn't it. ${t.d.cost}`;
  return `<div class="page learn">${back}<article class="split"><div class="mat">${board(g, { flip: side === 'b', last: t?.u || null, arrows: t ? [] : [[m.played.slice(0, 2), m.played.slice(2, 4), 'red']] })}</div><div class="text"><p class="kicker">Move ${m.no}, ${r.i + 1} of ${ms.length}</p><h1>${!t ? 'What would be better?' : t.show ? 'The better move' : t.busy ? 'Let\'s see' : t.d?.ok ? 'That\'s better' : 'Not quite'}</h1><p class="lead" role="status">${esc(text)}</p>${!t ? '<p class="q">The red arrow is the move you played. Find a better one on the board.</p>' : ''}
    <div class="btns">${t && !t.busy && !t.d?.ok && !t.show ? '<button class="btn" data-act="retry">Try again</button>' : ''}${!t?.d?.ok && !t?.show && !t?.busy ? '<button class="btn" data-act="reveal">Show me</button>' : ''}</div>
    <div class="nav">${r.i ? '<button class="btn" data-act="rback">Back</button>' : '<span></span>'}<button class="btn main" data-act="rnext">${last ? 'Whole game' : 'Next one'}</button></div></div></article></div>`;
}
function reviewPage() {
  startReview(); const r = review, back = `<nav class="top"><a class="btn ghosty" href="#">Home</a>${r.data && r.view !== 'all' ? '<button class="btn ghosty" data-act="rall">Whole game</button>' : '<span>Game recap</span>'}</nav>`; ctx = null;
  if (!r.data) return `<div class="page">${back}<h1>Looking back over your game</h1><p class="lead">Checking each of your moves for a better one. A long game can take half a minute.</p><div class="meter"><i style="width:${r.p * 100}%"></i></div></div>`;
  if (r.data.failed) return `<div class="page">${back}<h1>That didn't work</h1><p class="lead">The game couldn't be looked over.</p><button class="btn main" data-act="ragain">Try again</button></div>`;
  return r.view === 'one' ? recapOne(r, back) : r.view === 'quiz' ? recapQuiz(r, back) : recapAll(r, back);
}
const turnPage = () => { sel = null; review.tried = null; review.step = 0; render(); scrollTo(0, 0); };

/* ---------- sheets ---------- */
let live = null;
function sheet(html, { lock = false, refresh = null, kind = '' } = {}) {
  const el = $('#sheet'); live = refresh; el.dataset.kind = kind; if (!el.classList.contains('open')) sheet.back = document.activeElement?.dataset?.act;
  el.className = 'open'; el.dataset.lock = lock ? '1' : ''; const [, title, rest] = /^(<h2[^>]*>.*?<\/h2>)?([^]*)$/.exec(html);
  el.innerHTML = `<div class="veil" data-act="${lock ? '' : 'close'}"></div><div class="box" role="dialog" aria-modal="true" tabindex="-1"><div class="head">${title || '<span></span>'}${lock ? '' : '<button class="btn x" data-act="close">Close</button>'}</div><div class="in">${rest}</div></div>`;
  app.inert = true; (el.querySelector('[autofocus]') || el.querySelector('.box')).focus();
}
function refreshSheet() { const i = $('#sheet .in'); if (!live || !i) return; const f = document.activeElement?.dataset?.act && JSON.stringify(document.activeElement.dataset); i.innerHTML = live().replace(/^<h2[^>]*>.*?<\/h2>/, ''); if (f) [...i.querySelectorAll('[data-act]')].find(e => JSON.stringify(e.dataset) === f)?.focus(); }
function closeSheet() { const el = $('#sheet'); if (!el.classList.contains('open')) return; el.className = ''; el.innerHTML = ''; el.dataset.kind = ''; live = null; app.inert = false; if (sheet.back) document.querySelector(`#app [data-act="${sheet.back}"]`)?.focus({ preventScroll: true }); }
let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3800); }
const seg = (name, value, opts) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button type="button" data-act="${name}" data-v="${v}" aria-pressed="${String(v) === String(value)}">${l}</button>`).join('')}</div>`;
let pick = Object.assign({ level: 1, color: 'w', guide: true }, store.get('pick', {}));
const setupHtml = () => `<h2>Who do you want to play?</h2><div class="foes">${PLAYERS.map(p => `<button data-act="k-level" data-v="${p.id}" aria-pressed="${pick.level === p.id}"><b>${p.name}</b><span>${p.about}</span></button>`).join('')}</div><h3>You play</h3>${seg('k-color', pick.color, [['w', 'White, goes first'], ['b', 'Black']])}<div class="stick"><button class="btn main wide" data-act="start">Start the game</button></div>`;
const hostHtml = () => `<h2>Play a friend</h2><h3>You play</h3>${seg('k-color', pick.color, [['w', 'White'], ['b', 'Black']])}<h3>The guide</h3>${seg('k-guide', pick.guide, [['true', 'Allowed'], ['false', 'Not in this game']])}<p class="rule">If it's allowed, each of you can turn it on or off for yourself.</p><button class="btn main wide" data-act="create">Get a code</button>`;
const settingsHtml = () => { const c = cur(); return `<h2>${c ? 'Menu' : 'Settings'}</h2><div class="set-list">
  <div><b>Guide</b>${seg('p-guide', prefs.guide, [['full', 'Always on'], ['ask', 'When I ask'], ['off', 'Off']])}</div>
  <div><b>Names on pieces</b>${seg('p-names', prefs.names, [['true', 'Show'], ['false', 'Hide']])}</div>
  <div><b>Mark safe and risky squares</b>${seg('p-marks', prefs.marks, [['true', 'Yes'], ['false', 'No']])}</div>
  <div><b>Look</b>${seg('p-look', prefs.look, [['auto', 'Match my device'], ['light', 'Day'], ['dark', 'Night']])}</div>
  <div><b>Sound</b>${seg('p-sound', prefs.sound, [['true', 'On'], ['false', 'Off']])}</div></div>
  <button class="btn" data-act="marks">What the markings mean</button>
  ${!c ? `<label class="field">Your name<input data-name value="${esc(store.get('name', ''))}" maxlength="18"></label>` : c.kind === 'solo' ? '<h3>This game</h3><div class="btns"><button class="btn" data-act="setup">New game</button><button class="btn" data-act="rematch">Start this one over</button></div>' : `<h3>This game</h3><div class="btns">${!c.over && c.moves.length ? '<button class="btn" data-act="draw">Offer a draw</button><button class="btn danger" data-act="resign">Resign</button>' : ''}<button class="btn danger" data-act="leave">Leave the game</button></div>`}`; };
const marksHtml = () => { const row = (x, n, t) => `<li><span class="s ${x[1] || 'd'}">${x[0]}</span><div><b>${n}</b><p>${t}</p></div></li>`; return `<h2>What the markings mean</h2><ul class="marks">
  ${row(['<span class="mk safe"></span>'], 'Green dot', 'Your piece can go here safely.')}${row([piece('n') + '<span class="mk take"></span>'], 'Blue frame', 'You can take this piece without losing out.')}${row(['<span class="mk risk"></span>'], 'Red triangle', 'You can go here, but you\'d lose the piece for too little.')}
  ${row([piece('B') + '<span class="al">!</span>'], 'Red mark on a piece', 'Your opponent could win this piece now.')}${row(['', 'd last'], 'Yellow square', 'Where the last move came from and went to.')}${row(['', 'd bad'], 'Red stripes', 'Squares your opponent\'s pieces reach. Shown when you press "Their reach".')}${row(['<svg class="arrows" viewBox="0 0 100 100"><g class="ar"><path d="M20 80L62 38"/><path class="hd" d="M82 18L70 54L46 30z"/></g></svg>'], 'Green arrow', 'The move the guide suggests. A red arrow shows a threat.')}</ul>`; };

/* ---------- render and events ---------- */
function render() {
  const f = document.activeElement?.closest?.('#app [data-act]'), key = f && JSON.stringify(f.dataset), [p] = route(), y = $('.log')?.scrollTop;
  const inGame = (p === 'play' && S) || (p === 't' && V?.w && V?.b); document.body.classList.toggle('playing', !!inGame); if (!['play', 't'].includes(p)) danger = false;
  app.innerHTML = p === 'learn' ? learn() : p === 'openings' ? openings() : p === 'practice' ? practice() : p === 'review' && past?.moves?.length ? reviewPage() : p === 'play' && S ? game() : p === 't' ? (V ? (V.w && V.b ? game() : lobby()) : '<div class="page"><p>Finding your game.</p></div>') : (ctx = null, home());
  if (key) [...app.querySelectorAll('[data-act]')].find(e => JSON.stringify(e.dataset) === key)?.focus({ preventScroll: true });
  const log = $('.log'); if (log) log.scrollTop = 1e6; void y;
  if (slide) { const a = app.querySelector(`.mat .board [data-s="${slide.slice(0, 2)}"]`), b = app.querySelector(`.mat .board [data-s="${slide.slice(2, 4)}"] .pc`); if (a && b && !dropped && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const x = a.getBoundingClientRect(), z = b.parentElement.getBoundingClientRect(); b.animate([{ transform: `translate(${x.left - z.left}px,${x.top - z.top}px)`, zIndex: 4 }, { transform: 'none', zIndex: 4 }], { duration: 240, easing: 'ease-out' }); } slide = null; dropped = false; }
}
let dropped = false;
const A = {
  close: closeSheet, settings() { sheet(settingsHtml(), { refresh: settingsHtml }); }, menu() { A.settings(); }, marks() { sheet(marksHtml()); }, lessons() { sheet(lessonsHtml()); },
  sq(d) { lastSel = sel != null ? { from: sel, to: sq(d.s) } : null; tapSquare(d.s); }, meet(d) { hero = +d.i; render(); },
  promo(d) { const f = $('#sheet').done; closeSheet(); f?.(d.c); },
  setup() { sheet(setupHtml(), { refresh: setupHtml }); }, host() { named(() => sheet(hostHtml(), { refresh: hostHtml })); },
  start() { closeSheet(); newGame({ level: pick.level, me: pick.color }); }, create() { closeSheet(); V = null; say({ type: 'create', name: store.get('name'), opts: { color: pick.color, guide: pick.guide } }); toast('Setting up your game.'); },
  first() { newGame({ level: 1, me: 'w' }); }, rematch() { closeSheet(); const { fen, race, me, level, title, from } = S; newGame({ fen, race, me, level, title, moves: from ? [...from] : [], from }); }, harder() { closeSheet(); newGame({ level: S.level + 1, me: S.me }); },
  practice(d) { const p = PRACTICE.find(x => x.id === d.id); newGame({ fen: p.race ? RACE_FEN : p.fen, race: !!p.race, title: p.title, level: p.solo ? 4 : Math.min(3, Math.max(1, pick.level)) }); },
  ask() { asked = true; render(); think(); }, playtip() { const u = tip.data?.s?.uci; if (u) { sel = null; playMove(u); } }, danger() { danger = !danger; render(); if (danger) toast('Red stripes show every square they could reach next.'); },
  moves() { sheet(`<h2>Moves</h2>${movesHtml(cur())}`); }, keep() { commit(); }, unplay() { pend = null; warned = null; render(); think(); },
  undo() {
    const c = cur(); if (pend) return A.unplay(); if (c.kind === 'friend') return act({ type: 'offer', kind: 'undo' });
    const least = S.from?.length || 0, g = gameNow(c, null), n = turnOf(g) === S.me ? 2 : 1; thinking = ''; if (S.moves.length - n < Math.max(0, least)) return toast('This is where the game started.');
    S.moves.length -= n; S.over = null; shown = null; sel = null; asked = false; saveGame(); render(); think();
  },
  yes() { act({ type: 'reply', yes: true }); }, no() { act({ type: 'reply', yes: false }); }, draw() { closeSheet(); act({ type: 'offer', kind: 'draw' }); }, again() { closeSheet(); act({ type: 'again' }); },
  resign() { sheet('<h2>Give up this game?</h2><p>Your friend wins if you resign.</p><div class="btns"><button class="btn danger" data-act="resign2">Resign</button><button class="btn" data-act="close">Keep playing</button></div>'); }, resign2() { closeSheet(); act({ type: 'resign' }); },
  leave() { sheet('<h2>Leave this game?</h2><p>Your seat opens up, and you\'d need the code to come back.</p><div class="btns"><button class="btn danger" data-act="leave2">Leave</button><button class="btn" data-act="close">Stay</button></div>'); }, leave2() { closeSheet(); act({ type: 'leave' }); store.set('table', null); V = null; go(''); },
  async share() { const url = `${location.origin}/#t/${V.code}`; try { if (navigator.share) await navigator.share({ title: 'Pawn Up', text: 'Play chess with me', url }); else { await navigator.clipboard.writeText(url); toast('Link copied.'); } } catch (e) { if (e.name !== 'AbortError') toast('Copy the link shown on the page.'); } },
  answer(d) { const t = LESSONS[lesson.i].steps[lesson.s].task, n = +d.n; if (lesson.done) return; lesson.pick = [n]; solved(n === t.ok, n === t.ok ? t.yes : t.no); render(); },
  next() { const L = LESSONS[lesson.i]; if (lesson.s < L.steps.length - 1) { startStep(lesson.i, lesson.s + 1); render(); scrollTo(0, 0); } else { markLesson(lesson.i); const n = LESSONS[lesson.i + 1]; go(n ? 'learn/' + n.id : ''); } },
  back() { if (lesson.s > 0) { startStep(lesson.i, lesson.s - 1); render(); } else go('learn/' + LESSONS[lesson.i - 1].id); }, restep() { startStep(lesson.i, lesson.s); render(); },
  wnext() { const l = OPENINGS.find(o => o.id === route()[1]).lines[+route()[2]]; slide = l.moves[walk.n].uci; walk.n++; click('move'); render(); }, wback() { walk.n--; render(); }, jump(d) { walk.n = +d.n; render(); },
  rewalk() { walk = null; render(); }, hint() { walk.hint = 1; sel = null; render(); },
  playon() { const o = OPENINGS.find(x => x.id === route()[1]), l = o.lines[+route()[2]], ms = l.moves.map(m => m.uci); newGame({ me: l.side, level: Math.max(2, pick.level), moves: [...ms], from: ms }); },
  review() { keepPast(); closeSheet(); go('review'); }, lastgame() { go('review'); }, ragain() { review = null; render(); },
  rat(d) { const to = Math.max(0, Math.min(past.moves.length, +d.n)); if (to === review.at + 1) { slide = past.moves[to - 1]; click('move'); } review.at = to; render(); },
  ropen(d) { review.view = 'one'; review.i = +d.i; turnPage(); }, rquiz() { review.view = 'quiz'; review.i = 0; turnPage(); }, rall() { review.at = review.data.moments[review.i].ply + 1; review.view = 'all'; turnPage(); },
  rstep(d) { const n = +d.n, m = review.data.moments[review.i]; review.step = n; if (n) { slide = m.line[n - 1].u; click('move'); } render(); },
  rback() { if (review.i) { review.i--; turnPage(); } else A.rall(); }, rnext() { if (review.i < review.data.moments.length - 1) { review.i++; turnPage(); } else A.rall(); },
  retry() { review.tried = null; render(); }, reveal() { const m = review.data.moments[review.i]; review.tried = { u: m.best, show: true }; slide = m.best; render(); },
};
const act = m => say(m);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b?.dataset.act) return; const a = b.dataset.act, v = { true: true, false: false }[b.dataset.v] ?? b.dataset.v;
  if (a === 'sq' && skipClick) { skipClick = false; return; }
  if (a.startsWith('p-')) { setPref(a.slice(2), v); return refreshSheet(); }
  if (a.startsWith('k-')) { pick[a.slice(2)] = a === 'k-level' ? +v : v; store.set('pick', pick); return refreshSheet(); }
  A[a]?.(b.dataset);
});
document.addEventListener('input', e => { if (e.target.matches('[data-name]')) store.set('name', e.target.value.trim()); });
document.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, k = f.dataset.form;
  if (k === 'name') { const n = f.elements.name.value.trim(); if (!n) return; store.set('name', n); const then = $('#sheet').then; closeSheet(); then?.(); }
  if (k === 'join') { const c = f.code.value.trim().toUpperCase(); if (c) go('t/' + c); }
  if (k === 'login') { const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: f.password.value }) }).catch(() => null); if (r?.ok) return boot(); toast((await r?.json().catch(() => null))?.error || 'Couldn\'t reach the server. Try again.'); }
});
addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('#sheet').dataset.lock) closeSheet(); if (sel != null) { sel = null; render(); } return; }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], b = e.target.closest?.('.board [data-s]'); if (!d || !b) return;
  e.preventDefault(); const k = b.closest('.flip') ? -1 : 1, s = sq(b.dataset.s) + (d[0] + d[1] * 16) * k; if (s & 0x88 || s < 0) return;
  focusSq = sqName(s); b.tabIndex = -1; const n = app.querySelector(`.board:not(.still) [data-s="${focusSq}"]`); n.tabIndex = 0; n.focus();
});
/* dragging a piece works too */
let drag = null, skipClick = false;
document.addEventListener('pointerdown', e => { skipClick = false; const b = e.target.closest('.board:not(.still) [data-s]'); if (!b || e.button || !ctx?.side || ctx.tap || (e.pointerType !== 'mouse' && !document.body.classList.contains('playing'))) return; const p = ctx.g.b[sq(b.dataset.s)]; if (!p || (p & 8 ? 'b' : 'w') !== ctx.side || turnOf(ctx.g) !== ctx.side) return; drag = { from: b.dataset.s, x: e.clientX, y: e.clientY, on: false, id: e.pointerId }; });
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return; drag.on = true; sel = sq(drag.from); render(); const el = app.querySelector(`.board:not(.still) [data-s="${drag.from}"] .pc`), r = el?.parentElement.getBoundingClientRect(); drag.el = el; drag.cx = r.left + r.width / 2; drag.cy = r.top + r.height / 2; el?.classList.add('drag'); }
  if (drag.el) drag.el.style.transform = `translate(${e.clientX - drag.cx}px,${e.clientY - drag.cy}px) scale(1.25)`;
});
const endDrag = (e, ok) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on) return; skipClick = true; setTimeout(() => { skipClick = false; }, 60); const t = ok && document.elementFromPoint(e.clientX, e.clientY)?.closest('.board:not(.still) [data-s]'); if (t && t.dataset.s !== d.from) { dropped = true; lastSel = { from: sel, to: sq(t.dataset.s) }; tapSquare(t.dataset.s); dropped = false; } else render(); };
document.addEventListener('pointerup', e => endDrag(e, true)); document.addEventListener('pointercancel', e => endDrag(e, false));

async function boot() {
  const s = await fetch('/api/session').then(r => r.json()).catch(() => ({ ok: true })); version = /^[\w.-]+$/.test(s.version || '') ? s.version : '';
  if (!s.ok) { app.innerHTML = '<div class="page login"><h1>Pawn Up</h1><form data-form="login"><label>Password<input type="password" name="password" autocomplete="current-password" required autofocus></label><button class="btn main">Come in</button></form></div>'; return; }
  if (S) { try { gameNow({ ...S }, null); } catch { S = null; saveGame(); } }
  render(); think(); finish(); if (tableRoute()) { if (store.get('name')) connect(); else openTable(tableRoute()); }
}
installSprite($('#sprite')); boot();
