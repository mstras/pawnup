// Openings are data: a line is moves in short form, each with an optional {note}. test/content.js checks every move is legal.
import { Chess } from './shared/chess.js';

export const OPENINGS = [
  { id: 'italian', name: 'Italian Game', side: 'w', level: 'Good first openings', moves: '1. e4 e5 2. Nf3 Nc6 3. Bc4',
    idea: 'Get a pawn in the center, bring out a knight and a bishop, and castle early. Every move does something you can see.',
    plan: ['Castle within the first six moves.', 'Your bishop on c4 eyes f7, the weakest spot near the black king.', 'Prepare d4 with the quiet move c3, then take the center.'],
    lines: [
      { name: 'The quiet way', text: `e4 {Take space in the center, and open lines for your bishop and queen.} e5 {Black does the same.} Nf3 {A new piece out, attacking the pawn on e5.} Nc6 {The knight guards it.} Bc4 {The bishop aims at f7, which only the king guards.} Bc5 {Black mirrors you.} c3 {Prepares d4, so that if Black takes, you can take back with a pawn.} Nf6 {Black attacks your pawn on e4.} d3 {Guards e4 and keeps everything solid.} d6 {Black does the same.} O-O {King safe, rook ready.} O-O`, end: 'Both sides are ready. Bring your last knight out through d2, and look for the right moment to play d4.' },
      { name: 'When Black attacks e4 first', text: `e4 e5 Nf3 Nc6 Bc4 Nf6 {Called the Two Knights. Black hits your pawn right away.} d3 {The calm answer. Guard the pawn and carry on.} Be7 {A modest square, getting ready to castle.} O-O O-O Re1 {The rook supports the pawn on e4.} d6 c3 {Later you can play d4. It also gives your bishop a retreat to c2.}`, end: 'You have a sound, easy position. There is no hurry.' },
    ] },
  { id: 'queens-gambit', name: 'Queen\'s Gambit', side: 'w', level: 'Good first openings', moves: '1. d4 d5 2. c4',
    idea: 'Offer a side pawn to pull Black\'s pawn away from the center. It\'s called a gambit, but Black can\'t really keep the pawn.',
    plan: ['Pressure d5 with your c pawn, your knight on c3 and your bishop on g5.', 'If Black takes on c4, don\'t panic. You nearly always win the pawn back.', 'Finish with e3, bring out the last bishop, and castle.'],
    lines: [
      { name: 'Declined: Black says no thanks', text: `d4 {Take the center with the queen's pawn. The queen already guards it.} d5 {Black stops you from playing e4.} c4 {The gambit. You offer this pawn to loosen Black's grip on the center.} e6 {Declined. Black props up d5, though the bishop on c8 is now shut in.} Nc3 {Another attacker on d5.} Nf6 {Another defender.} Bg5 {This pins the knight to the queen. If it moves away, you can take her.} Be7 {Black breaks the pin.} e3 {Guards d4 and lets your other bishop out.} O-O Nf3 {All your pieces are heading to good squares.} h6 {Black asks the bishop what it wants.} Bh4 {It steps back but keeps looking at the knight.} b6 {Black gives the shut-in bishop a way out through b7.}`, end: 'This is one of the most played positions in chess. Next come the rook to c1, the bishop to d3, and castling.' },
      { name: 'Accepted: Black takes the pawn', text: `d4 d5 c4 dxc4 {Accepted. Black has a pawn, but gave up the center for it.} Nf3 {Stops Black from hitting back with e5.} Nf6 e3 {Now your bishop attacks the pawn on c4.} e6 Bxc4 {You have your pawn back, and a piece out as well.} c5 {Black strikes at your center.} O-O a6 {Black plans b5, to chase the bishop.}`, end: 'Material is even and you\'re already castled. Queen to e2 is a common next move, followed by a rook to d1.' },
      { name: 'When Black tries to keep the pawn', text: `d4 d5 c4 dxc4 e3 {You will take back on c4 next.} b5 {Black guards the extra pawn. This is the mistake people hope for.} a4 {Hit the guard at once.} c6 {Black guards the guard.} axb5 {Open the line toward the corner.} cxb5 Qf3 {Now look along the diagonal. The rook on a8 has nowhere to go.}`, end: 'Black must give up at least a piece to save the rook. This is why the Queen\'s Gambit isn\'t really a sacrifice.' },
      { name: 'Slav: Black props up with c6', text: `d4 d5 c4 c6 {The Slav. Black guards d5 without shutting in the bishop on c8.} Nf3 Nf6 Nc3 dxc4 {Now Black takes, because b5 can guard the pawn.} a4 {You stop b5 before it happens.} Bf5 {The bishop gets out, which is the point of the Slav.} e3 e6 Bxc4 {Your pawn is back.} Bb4 O-O O-O`, end: 'Balanced and rich. You want to play e4 someday, and Black\'s bishop on f5 is there to stop it.' },
      { name: 'A trap to know, set by Black', side: 'b', text: `d4 d5 c4 e6 Nc3 Nf6 Bg5 Nbd7 {This looks careless. The knight on f6 is pinned to the queen, so is d5 loose?} cxd5 exd5 Nxd5 {White thinks the pinned knight can't take back.} Nxd5 {It can. Black lets the queen go.} Bxd8 Bb4+ {Check, and White has only one way to block.} Qd2 {The queen has to step in.} Bxd2+ Kxd2 Kxd8`, end: 'Count the pieces. Black is a whole knight ahead. As White, bring out e3 and Nf3 before you try to win that pawn.' },
    ] },
  { id: 'london', name: 'London System', side: 'w', level: 'Good first openings', moves: '1. d4 d5 2. Bf4',
    idea: 'The same sturdy setup against almost anything Black does. Popular because there is little to memorize.',
    plan: ['Build a triangle of pawns on d4, e3 and c3.', 'Get the dark bishop out to f4 before you play e3, or it\'s shut in.', 'Put a knight on e5 when you can.'],
    lines: [
      { name: 'The main setup', text: `d4 {Center first.} d5 Bf4 {The bishop goes outside the pawns before they close behind it.} Nf6 e3 {Solid, and lets the other bishop out.} c5 {Black pokes at d4.} c3 {Now the triangle is finished.} Nc6 Nd2 {This knight can go to f3 or support e4.} e6 Ngf3 Bd6 {Black offers to trade bishops.} Bg3 {Let Black take. Your h pawn would take back and open a line for your rook.} O-O Bd3 {Aiming at h7, next to the black king.}`, end: 'Castle, then look at Ne5. Your bishops point at Black\'s king without you having memorized much.' },
      { name: 'When Black goes after b2', text: `d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 {The queen looks at b2, which your bishop used to guard.} Qb3 {Guard it and offer a trade of queens.} c4 {Black pushes your queen away.} Qxb6 {Trade. Stepping back to c2 looks natural, but then bishop to f5 is awkward for your queen.} axb6 {Black gets doubled pawns.} a3 {Keeps the pawn from coming to b4 with help from the rook.} b5 Nd2`, end: 'Queens are off and nothing of yours is weak. Plan e4 to open the center.' },
    ] },
  { id: 'scholars', name: 'Stopping quick attacks', side: 'b', level: 'Good first openings', moves: '1. e4 e5 2. Bc4 or 2. Qh5',
    idea: 'Beginners meet these early attacks all the time. Answer calmly and you come out ahead.',
    plan: ['See the threat first. It\'s nearly always against f7.', 'Bring out a piece that guards something and attacks something.', 'Chase the queen with moves you wanted to play anyway.'],
    lines: [
      { name: 'Against the four-move checkmate', text: `e4 e5 Bc4 {The bishop aims at f7.} Nc6 {Your knight guards e5.} Qh5 {Now White threatens checkmate on f7.} g6 {Block the queen and make her move.} Qf3 {She threatens f7 again from here.} Nf6 {Blocked. Your knight is out, and the threat is gone.}`, end: 'You have two pieces out. White has a queen who will soon need to move again. Bishop to g7 and castling come next.' },
      { name: 'The fastest checkmate of all', text: `f3 {White weakens the king for no reason.} e5 g4 {And again. The diagonal to the king is wide open.} Qh4# {Checkmate in two moves.}`, end: 'It\'s called Fool\'s Mate. The lesson is to be careful with the f and g pawns while your king is behind them.' },
    ] },

  { id: 'ruy', name: 'Ruy Lopez', side: 'w', level: 'Next openings', moves: '1. e4 e5 2. Nf3 Nc6 3. Bb5',
    idea: 'Go after the knight that guards e5. The pressure is slow and lasting. Also called the Spanish.',
    plan: ['Keep the bishop, and drop back to a4 and then b3 when chased.', 'Castle, put the rook on e1, then play c3 and d4.', 'Bring the queen\'s knight around: d2, f1, g3.'],
    lines: [
      { name: 'The main road', text: `e4 e5 Nf3 Nc6 Bb5 {The bishop leans on the knight that guards e5.} a6 {Black asks it to decide.} Ba4 {Keep the pressure.} Nf6 {Black counterattacks e4.} O-O {You let the pawn hang for a moment, because your rook will soon win it back.} Be7 {Black gets ready to castle.} Re1 {Now e4 is guarded, so e5 is really threatened.} b5 {Black pushes the bishop off.} Bb3 {It lands on a good diagonal, facing f7.} d6 {Guards e5 for good.} c3 {Prepares d4, and gives the bishop c2 if it's chased again.} O-O`, end: 'You\'ve reached one of the great battlegrounds of chess. White usually plays h3 next, to stop a pin on g4, and then d4.' },
      { name: 'Why not just win the pawn?', text: `e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 {Take the guard.} dxc6 Nxe5 {A free pawn?} Qd4 {No. The queen attacks both the knight and your pawn on e4.} Nf3 {The knight has to run.} Qxe4+ {Black has the pawn back, with check.}`, end: 'So the threat to e5 isn\'t real until your own e4 pawn is guarded. That\'s why White castles and plays Re1 first.' },
      { name: 'The Berlin', text: `e4 e5 Nf3 Nc6 Bb5 Nf6 {Black skips a6 and hits e4 at once.} O-O Nxe4 {Black takes it.} d4 {Open the center while the black king is still in it.} Nd6 {The knight attacks your bishop.} Bxc6 dxc6 dxe5 {Now your pawn attacks the knight.} Nf5 Qxd8+ {Trade queens.} Kxd8 {Black can no longer castle.}`, end: 'No queens, but plenty to play for. You have an extra pawn on the king\'s side, and Black has two bishops. It\'s known for being very hard to beat.' },
    ] },
  { id: 'scotch', name: 'Scotch Game', side: 'w', level: 'Next openings', moves: '1. e4 e5 2. Nf3 Nc6 3. d4',
    idea: 'Open the center straight away instead of building up slowly.',
    plan: ['Get your pieces out fast, since the center is open for both sides.', 'Your knight on d4 is strong. Support it.', 'Castle on either side.'],
    lines: [
      { name: 'Black attacks the knight', text: `e4 e5 Nf3 Nc6 d4 {Break open the center on move three.} exd4 Nxd4 {Your knight stands in the middle of the board.} Bc5 {Black attacks it.} Be3 {Guard it, and set up a possible discovered attack on the bishop.} Qf6 {A third attacker on d4.} c3 {A third guard.} Nge7 Bc4 {Out comes the bishop, and you can castle next.} O-O O-O`, end: 'Everything is guarded and your king is safe.' },
      { name: 'Black attacks the pawn', text: `e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 {Black goes for e4 instead.} Nxc6 bxc6 e5 {Push, and the knight must answer.} Qe7 {Black pins your pawn to the king, so it can't take.} Qe2 {Break the pin. Now the knight is really attacked.} Nd5 c4 {Chase it again.}`, end: 'A sharp position with queens facing each other. Black usually answers with Ba6 or Nb6.' },
    ] },
  { id: 'caro', name: 'Caro-Kann', side: 'b', level: 'Next openings', moves: '1. e4 c6',
    idea: 'A solid answer to e4. You challenge the center on move two and keep your bishop free.',
    plan: ['Play d5 next, always.', 'Get the light bishop out before you play e6.', 'You\'re hard to break down, so be patient.'],
    lines: [
      { name: 'The classical line', text: `e4 c6 {Prepare d5, so that you can take back with a pawn.} d4 d5 {Now White has to decide about e4.} Nc3 {White guards it.} dxe4 Nxe4 Bf5 {Your bishop is out, attacking the knight. That's the whole point of this opening.} Ng3 {The knight steps away and attacks your bishop.} Bg6 {Step back.} h4 {White threatens h5, to trap the bishop.} h6 {Give it a square on h7.}`, end: 'Next come Nd7, e6 and Nf6. Your position has no weak spots.' },
      { name: 'When White pushes past', text: `e4 c6 d4 d5 e5 {White takes space.} Bf5 {The bishop gets out first.} Nf3 e6 {Now it's safe to close the door behind it.} Be2 c5 {Strike at d4, which holds White's pawns together.}`, end: 'Pile up on d4 with your knights and queen. White\'s pawns look strong, but they need guarding.' },
    ] },
  { id: 'french', name: 'French Defense', side: 'b', level: 'Next openings', moves: '1. e4 e6',
    idea: 'Let White have the center for a moment, then attack it from the side.',
    plan: ['Hit d4 with c5, Nc6 and Qb6.', 'Your bishop on c8 is shut in, so find it a job later.', 'Expect locked pawns and long plans.'],
    lines: [
      { name: 'Advance: White pushes', text: `e4 e6 {A modest step that prepares d5.} d4 d5 {Challenge e4.} e5 {White locks the center.} c5 {Attack the bottom of the pawn chain.} c3 {White props it up.} Nc6 {Another attacker on d4.} Nf3 Qb6 {And another. The queen also looks at b2.}`, end: 'Everything you have points at d4. A knight often joins in from h6 or e7, on its way to f5.' },
      { name: 'Exchange: White trades', text: `e4 e6 d4 d5 exd5 exd5 {The board is balanced, and your bishop on c8 is free again.} Nf3 Nf6 Bd3 Bd6 O-O O-O`, end: 'Equal and simple. Bring out the rest of your pieces and make a plan.' },
    ] },
  { id: 'scandi', name: 'Scandinavian Defense', side: 'b', level: 'Next openings', moves: '1. e4 d5',
    idea: 'Challenge the center on move one. White has only one good reply, so there is less to learn.',
    plan: ['Your queen comes out early, so give her a safe home on a5.', 'Play c6 to give her a way back.', 'Get the light bishop out before e6.'],
    lines: [
      { name: 'Queen to a5', text: `e4 d5 {Straight at the center.} exd5 Qxd5 Nc3 {White attacks your queen with a new piece.} Qa5 {Safe here, and still useful.} d4 Nf6 Nf3 c6 {A back door for the queen, to c7 or d8.} Bc4 Bf5 {The bishop is out in time.}`, end: 'Next come e6 and Nbd7. Your shape is much like the Caro-Kann.' },
    ] },

  { id: 'sicilian', name: 'Sicilian Defense', side: 'b', level: 'For experienced players', moves: '1. e4 c5',
    idea: 'Fight for d4 with a side pawn. The board becomes lopsided, so both sides play to win.',
    plan: ['Trade your c pawn for White\'s d pawn, then use the open c column.', 'Attack on the queen\'s side while White attacks your king.', 'Timing matters more here than in quiet openings.'],
    lines: [
      { name: 'Najdorf', text: `e4 c5 {Control d4 without copying White.} Nf3 d6 d4 {White opens the center.} cxd4 {A side pawn for a center pawn.} Nxd4 Nf6 {Attack e4, so White has to guard it.} Nc3 a6 {The Najdorf. It keeps White's pieces off b5 and prepares b5 for you.} Be3 e5 {Kick the knight.} Nb3 Be6 {Watch d5, the hole you left behind.}`, end: 'White often plays f3 and Qd2, castles long and pushes pawns at your king. You answer on the other side with b5.' },
      { name: 'Dragon', text: `e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 {Your bishop will live on g7, breathing down the long diagonal.} Be3 Bg7 f3 {White guards e4 and keeps your knight off g4.} O-O Qd2 {White plans Bh6, to trade off your best bishop.} Nc6 Bc4 {It also stops you from playing d5.} Bd7`, end: 'A race. White castles long and pushes the h pawn. You use the c column, starting with Rc8. One slow move can decide it.' },
    ] },
  { id: 'kings-indian', name: 'King\'s Indian Defense', side: 'b', level: 'For experienced players', moves: '1. d4 Nf6 2. c4 g6',
    idea: 'Give White the whole center, get your king safe, then hit back with e5.',
    plan: ['Bishop to g7 and castle at once.', 'Break with e5. When White plays d5, the center locks.', 'Then go for White\'s king with f5.'],
    lines: [
      { name: 'The classical line', text: `d4 Nf6 {Stops e4 for now.} c4 g6 Nc3 Bg7 {The bishop will be strong once the center opens.} e4 {White takes everything you offer.} d6 {Holds back e5.} Nf3 O-O Be2 e5 {Your strike. If White takes twice, the queens come off and you're fine.} O-O Nc6 {Adds pressure to d4.} d5 {White locks the center and hits the knight.} Ne7 {It heads for the king's side.}`, end: 'Now both sides know their jobs. White goes c5 on one side, and you go Nd7 and f5 on the other.' },
    ] },
  { id: 'nimzo', name: 'Nimzo-Indian Defense', side: 'b', level: 'For experienced players', moves: '1. d4 Nf6 2. c4 e6 3. Nc3 Bb4',
    idea: 'Pin the knight so White can\'t play e4. You\'re ready to give up the bishop to damage White\'s pawns.',
    plan: ['Control e4 with pieces rather than pawns.', 'Trade on c3 when it gives White doubled pawns.', 'Put your pawns where your remaining bishop can move freely.'],
    lines: [
      { name: 'White plays e3', text: `d4 Nf6 c4 e6 Nc3 Bb4 {The pin. The knight can't help with e4 now.} e3 {Sound and popular.} O-O Bd3 d5 {Now a pawn covers e4 too.} Nf3 c5 {Challenge from both sides.} O-O Nc6`, end: 'The center is full of tension, and either side can release it. Look before every trade on c4 or d4.' },
      { name: 'White asks with a3', text: `d4 Nf6 c4 e6 Nc3 Bb4 a3 {White asks at once.} Bxc3+ bxc3 {White has two bishops, but doubled pawns on column c.} c5 {Fix those pawns where they are.} e3 Nc6 Bd3 O-O`, end: 'Your targets are the pawns on c3 and c4. Ba6 and Na5 often gang up on c4.' },
    ] },
  { id: 'english', name: 'English Opening', side: 'w', level: 'For experienced players', moves: '1. c4',
    idea: 'Control the center from the side and keep your plans hidden.',
    plan: ['Bishop to g2, aiming down the long diagonal.', 'Press on d5 with your knight, pawn and bishop.', 'Expand on the queen\'s side with b4.'],
    lines: [
      { name: 'A Sicilian with an extra move', text: `c4 {Watches d5 without committing your center pawns.} e5 Nc3 Nf6 Nf3 {Attacks e5.} Nc6 g3 {Your bishop will sit on g2.} d5 {Black opens the center.} cxd5 Nxd5 Bg2 {Now it bears down on the knight.} Nb6 {The knight steps off the diagonal.} O-O Be7`, end: 'This is the Sicilian with colors swapped and an extra move for you. Next come d3 and either a3 or Rb1, getting ready for b4.' },
    ] },
  { id: 'kings-gambit', name: 'King\'s Gambit', side: 'w', level: 'For experienced players', moves: '1. e4 e5 2. f4',
    idea: 'Give up a pawn for an open board and an attack on f7. Risky for both kings, and a lot of fun.',
    plan: ['Get d4 in and take back on f4 with your bishop.', 'Use the open f column after castling.', 'Keep attacking. If things slow down, you\'re just a pawn behind.'],
    lines: [
      { name: 'Accepted', text: `e4 e5 f4 {Offer a pawn to pull Black's off the center.} exf4 Nf3 {First, stop the queen from giving check on h4.} g5 {Black holds on to the extra pawn.} h4 {Hit the pawn chain right away.} g4 {It pushes your knight.} Ne5 {Into the center, attacking g4 and f7.} Nf6 {Black guards g4 and attacks e4.} Bc4 {Now f7 is attacked twice.} d5 {Black gives a pawn back to block your bishop.} exd5`, end: 'Wild, and known for hundreds of years. You\'ll castle or play d4, and then go after f4.' },
      { name: 'Declined', text: `e4 e5 f4 Bc5 {Black declines, and the bishop makes castling hard for you.} Nf3 {Not fxe5, because Qh4+ would be very strong.} d6 {Guards e5.} Nc3 Nf6 Bc4 Nc6 d3 {Solid, and it opens a line for your other bishop.}`, end: 'Na4 is a useful idea now. Trade off the bishop on c5 and you can castle.' },
    ] },
  { id: 'traps', name: 'Famous traps', side: 'w', level: 'For experienced players', moves: 'Short games worth knowing',
    idea: 'You won\'t win every game with these, but each one teaches a pattern you\'ll see again.',
    plan: ['Ask why the losing side\'s move looked natural.', 'Learn the pattern, not only the moves.'],
    lines: [
      { name: 'Légal\'s Mate', text: `e4 e5 Nf3 d6 Bc4 Bg4 {Black pins your knight to the queen.} Nc3 g6 {A slow move at the wrong time.} Nxe5 {You step out of the pin and leave the queen hanging.} Bxd1 {Black can't resist.} Bxf7+ Ke7 {The only square.} Nd5# {Three small pieces deliver checkmate.}`, end: 'A pin to the queen isn\'t absolute. If you have something better than the queen, the piece can move.' },
      { name: 'Fried Liver Attack', text: `e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 {Two attackers on f7.} d5 {Black blocks the bishop.} exd5 Nxd5 {Natural, but risky. Na5 is the usual move here.} Nxf7 {Give up the knight to drag the king out.} Kxf7 Qf3+ {Check, and it also attacks the knight on d5.} Ke6 {The king has to stay and guard it.} Nc3 {Pile on the pinned knight.}`, end: 'Black is a piece ahead, but the king is stuck in the middle of the board. It\'s very hard to defend.' },
    ] },
];

const parse = text => [...text.matchAll(/(\S+?)(?:\s+\{([^}]*)\})?(?=\s|$)/g)].map(m => ({ san: m[1], note: m[2] || '' }));
// Turn the short form into moves once, and index every position for names and for the computer's opening book.
const names = new Map(), known = new Map();
export const pos = g => g.fen().split(' ').slice(0, 3).join(' ');
for (const o of OPENINGS) for (const l of o.lines) {
  const g = new Chess(); l.side ||= o.side; l.id = o.lines.indexOf(l);
  l.moves = parse(l.text).map(({ san, note }) => {
    const m = g.fromSan(san); if (!m) throw new Error(`${o.name}, ${l.name}: ${san} is not legal`);
    const uci = g.uci(m), k = pos(g);
    if (!['traps', 'scholars'].includes(o.id) && l.name !== 'When Black tries to keep the pawn' && !/trap|Why not/.test(l.name)) known.set(k, new Set([...(known.get(k) || []), uci]));
    const full = g.san(m); g.make(m); return { san: full, uci, note };
  });
}
// The move that gives an opening its name, and the names of positions along the way.
for (const [line, name] of [
  ['e4', 'King\'s Pawn Opening'], ['d4', 'Queen\'s Pawn Opening'], ['c4', 'English Opening'], ['Nf3', 'Réti Opening'],
  ['e4 e5 Nf3 Nc6 Bc4', 'Italian Game'], ['e4 e5 Nf3 Nc6 Bc4 Nf6', 'Two Knights Defense'], ['e4 e5 Nf3 Nc6 Bb5', 'Ruy Lopez'], ['e4 e5 Nf3 Nc6 Bb5 Nf6', 'Berlin Defense'], ['e4 e5 Nf3 Nc6 d4', 'Scotch Game'], ['e4 e5 f4', 'King\'s Gambit'], ['e4 e5 Nc3', 'Vienna Game'], ['e4 e5 Bc4', 'Bishop\'s Opening'], ['e4 e5 Nf3 Nf6', 'Petrov Defense'], ['e4 e5 Nf3 d6', 'Philidor Defense'],
  ['e4 c5', 'Sicilian Defense'], ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', 'Sicilian, Najdorf'], ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', 'Sicilian, Dragon'],
  ['e4 e6', 'French Defense'], ['e4 c6', 'Caro-Kann Defense'], ['e4 d5', 'Scandinavian Defense'], ['e4 d6', 'Pirc Defense'], ['e4 g6', 'Modern Defense'], ['e4 Nf6', 'Alekhine\'s Defense'],
  ['d4 d5 c4', 'Queen\'s Gambit'], ['d4 d5 c4 e6', 'Queen\'s Gambit Declined'], ['d4 d5 c4 dxc4', 'Queen\'s Gambit Accepted'], ['d4 d5 c4 c6', 'Slav Defense'], ['d4 d5 Bf4', 'London System'], ['d4 Nf6 Bf4', 'London System'], ['d4 Nf6 Nf3 e6 Bf4', 'London System'],
  ['d4 Nf6 c4 g6', 'King\'s Indian Defense'], ['d4 Nf6 c4 e6 Nc3 Bb4', 'Nimzo-Indian Defense'], ['d4 f5', 'Dutch Defense'],
]) { const g = new Chess(); for (const s of line.split(' ')) { const m = g.fromSan(s); if (!m) throw new Error(`${name}: ${s}`); g.make(m); } names.set(pos(g), { name }); }
const LINKS = { italian: ['Italian Game', 'Two Knights Defense'], ruy: ['Ruy Lopez', 'Berlin Defense'], scotch: ['Scotch Game'], 'kings-gambit': ['King\'s Gambit'], scholars: ['Bishop\'s Opening'], sicilian: ['Sicilian Defense', 'Sicilian, Najdorf', 'Sicilian, Dragon'], french: ['French Defense'], caro: ['Caro-Kann Defense'], scandi: ['Scandinavian Defense'], 'queens-gambit': ['Queen\'s Gambit', 'Queen\'s Gambit Declined', 'Queen\'s Gambit Accepted', 'Slav Defense'], london: ['London System'], 'kings-indian': ['King\'s Indian Defense'], nimzo: ['Nimzo-Indian Defense'], english: ['English Opening'] };
for (const n of names.values()) n.id = Object.keys(LINKS).find(k => LINKS[k].includes(n.name)) || null;

// The name of the opening being played, from the list of moves so far.
export function nameOf(history) {
  const g = new Chess(); let found = null;
  for (const u of history.slice(0, 16)) { if (!g.move(u)) break; found = names.get(pos(g)) || found; }
  return found;
}
export const book = g => [...(known.get(pos(g)) || [])].map(u => g.find(u)).filter(Boolean);
