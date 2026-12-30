// Games between friends. The server keeps the moves and checks each one against the rules.
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { randomInt } from 'node:crypto';
import { Chess } from '../public/shared/chess.js';

export class RuleError extends Error {}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', DAY = 86400_000, MAX = 500;
const clean = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 18) || 'Friend';
const other = c => (c === 'w' ? 'b' : 'w');

export class Tables {
  constructor(dir) { this.file = join(dir, 'tables.json'); this.dir = dir; this.all = new Map(); this.live = new Map(); this.dirty = false; this.timer = null; }
  async load() {
    await mkdir(this.dir, { recursive: true });
    let raw; try { raw = await readFile(this.file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    let list; try { list = JSON.parse(raw); } catch { await rename(this.file, `${this.file}.broken-${Date.now()}`); console.error('The saved games file was damaged. It was set aside and a new one started.'); return; }
    for (const t of list) if (Date.now() - t.at < 60 * DAY) this.all.set(t.code, t);
  }
  save() { this.dirty = true; this.timer ||= setTimeout(() => { this.timer = null; this.write().catch(e => console.error('Saving failed:', e.message)); }, 1000); this.timer.unref?.(); }
  async write() { if (!this.dirty) return; this.dirty = false; const tmp = this.file + '.tmp'; try { await writeFile(tmp, JSON.stringify([...this.all.values()]), { mode: 0o600 }); await rename(tmp, this.file); } catch (e) { this.dirty = true; throw e; } }
  flush() { if (!this.dirty) return; this.dirty = false; writeFileSync(this.file + '.tmp', JSON.stringify([...this.all.values()]), { mode: 0o600 }); renameSync(this.file + '.tmp', this.file); }

  create(token, name, opts = {}) {
    for (const [c, t] of this.all) if (Date.now() - t.at > 60 * DAY) this.all.delete(c);
    if (this.all.size >= MAX) { const idle = [...this.all.values()].filter(t => !this.live.get(t.code)?.size).sort((a, b) => a.at - b.at)[0]; if (!idle) throw new RuleError('This server has too many games open. Try again later.'); this.all.delete(idle.code); }
    let code; do code = Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (this.all.has(code));
    const color = ['w', 'b'].includes(opts?.color) ? opts.color : 'wb'[randomInt(2)];
    const t = { code, seats: { w: null, b: null }, guide: opts?.guide !== false, moves: [], over: null, offer: null, wins: {}, game: 1, at: Date.now() };
    t.seats[color] = { token, name: clean(name) }; this.all.set(code, t); this.save(); return t;
  }
  join(code, token, name) {
    const t = this.all.get(String(code || '').toUpperCase()); if (!t) throw new RuleError('No game has that code. Check it and try again.');
    if (this.seat(t, token)) return t;
    const free = ['w', 'b'].find(c => !t.seats[c]); if (!free) throw new RuleError('That game already has two players.');
    t.seats[free] = { token, name: clean(name) }; t.at = Date.now(); this.save(); return t;
  }
  seat(t, token) { return ['w', 'b'].find(c => t.seats[c]?.token === token) || null; }
  attach(t, token, ws) { if (!this.live.has(t.code)) this.live.set(t.code, new Map()); this.live.get(t.code).set(ws, token); this.tell(t); }
  detach(t, token, ws) { const l = this.live.get(t.code); if (!l) return; l.delete(ws); if (!l.size) this.live.delete(t.code); this.tell(t); }
  leave(t, token) { const c = this.seat(t, token); if (c) { t.seats[c] = null; t.offer = null; } for (const [ws, tk] of this.live.get(t.code) || []) if (tk === token) this.live.get(t.code).delete(ws); if (!t.seats.w && !t.seats.b) { this.all.delete(t.code); this.live.delete(t.code); } this.save(); this.tell(t); }

  view(t, token) {
    const on = new Set(this.live.get(t.code)?.values()), who = c => t.seats[c] && { name: t.seats[c].name, online: on.has(t.seats[c].token), wins: t.wins[c] || 0 };
    return { type: 'state', code: t.code, you: this.seat(t, token), w: who('w'), b: who('b'), guide: t.guide, moves: t.moves, over: t.over, offer: t.offer, game: t.game };
  }
  tell(t) { for (const [ws, token] of this.live.get(t.code) || []) { try { ws.send(JSON.stringify(this.view(t, token))); } catch { /* closing */ } } }

  act(t, token, m) {
    const me = this.seat(t, token); if (!me) throw new RuleError('You\'re not playing in this game.');
    const g = new Chess(); for (const u of t.moves) g.move(u);
    const turn = g.turn ? 'b' : 'w', need = ok => { if (!ok) throw new RuleError('That can\'t be done right now.'); };
    if (m.type === 'move') {
      need(!t.over); if (!t.seats[other(me)]) throw new RuleError('Wait for your friend to join.');
      if (turn !== me || m.n !== t.moves.length) throw new RuleError('It\'s not your turn yet.');
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m.u || '')) throw new RuleError('That move isn\'t allowed.');
      const mv = g.move(m.u); if (!mv) throw new RuleError('That move isn\'t allowed.');
      t.moves.push(m.u); t.offer = null; const o = g.over(); if (o) this.end(t, o);
    } else if (m.type === 'resign') { need(!t.over && t.moves.length); this.end(t, { result: other(me), why: 'resign' }); }
    else if (m.type === 'offer') { need(!t.over && !t.offer && ['draw', 'undo'].includes(m.kind) && t.moves.length > (m.kind === 'undo' && me === 'b' ? 1 : 0)); t.offer = { kind: m.kind, by: me, n: t.moves.length }; }
    else if (m.type === 'reply') {
      need(t.offer && t.offer.by !== me && !t.over); const o = t.offer; t.offer = null;
      if (m.yes && o.kind === 'draw') this.end(t, { result: 'draw', why: 'agreed' });
      if (m.yes && o.kind === 'undo') { t.moves.pop(); if ((t.moves.length % 2 ? 'b' : 'w') !== o.by) t.moves.pop(); }
    } else if (m.type === 'again') { need(t.over); const { w, b } = t.seats, wins = t.wins; t.seats = { w: b, b: w }; t.wins = { w: wins.b || 0, b: wins.w || 0 }; t.moves = []; t.over = null; t.offer = null; t.game++; }
    else throw new RuleError('That can\'t be done right now.');
    t.at = Date.now(); this.save(); this.tell(t);
  }
  end(t, o) { t.over = o; t.offer = null; if (o.result !== 'draw') t.wins[o.result] = (t.wins[o.result] || 0) + 1; }
}
