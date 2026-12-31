<p align="center"><img src="public/icon.svg" width="96" alt=""></p>
<h1 align="center">Pawn Up</h1>
<p align="center">Self-hosted chess for people who are learning.</p>
<p align="center">
  <a href="https://github.com/mstras/pawnup/actions/workflows/image.yml"><img src="https://github.com/mstras/pawnup/actions/workflows/image.yml/badge.svg" alt="Build status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-35203F" alt="MIT license"></a>
</p>

![Pawn Up on a laptop and a phone. The laptop shows a game with the guide suggesting a move.](docs/hero.png)

Pawn Up starts at "this is a pawn" and goes all the way to full games, with a guide beside you that explains itself in plain English. If you already play, use it to learn openings like the Queen's Gambit, with the reasons behind the moves.

[Lessons](#lessons-from-zero) | [The guide](#a-guide-that-explains-itself) | [Openings](#openings) | [Playing](#play-and-practice) | [Game recap](#game-recap) | [Install](#install) | [Settings](#settings) | [Updating](#updating-and-backups) | [Questions](#questions) | [Development](#development)

## Lessons from zero

![Four phones showing lessons: the goal, collecting stars with a rook, how a knight moves, and a fork](docs/lessons.png)

Lessons are short and happen on a real board, with something to try in almost every step.

| The basics | Next steps |
| --- | --- |
| The goal, the board, and how each piece moves | Forks, pins and skewers |
| Check, checkmate and stalemate | Checkmates to know |
| Castling and en passant | Winning with pawns |
| What pieces are worth, and spotting danger | Reading chess moves |
| Starting a game, and stopping the four-move checkmate | |

## A guide that explains itself

![Four phones: a piece in danger, safe and risky squares, a warning before a mistake, and the squares an opponent can reach](docs/guide.png)

- **It tells you what's in danger** after your opponent moves.
- **It suggests a move and says why.** "It attacks the king and rook at the same time. That's a fork."
- **It stops you before you give a piece away,** and lets you take the move back or keep it.
- **It gets out of the way.** Set it to always on, only when you ask, or off.

Tap a piece and the board marks where it can go:

| Mark | Meaning |
| --- | --- |
| Green dot | Safe to go here |
| Blue frame | You can take this piece |
| Red triangle | You can go here, but you'd lose the piece |
| Red `!` on a piece | Your opponent could win this piece now |
| Red stripes | Squares your opponent can reach, shown when you press **Their reach** |

Each mark has its own shape, so you don't have to rely on color. Piece names are shown on the board and can be turned off in Settings.

## Openings

![The Queen's Gambit page on a laptop, and a walk-through of it on a phone](docs/openings.png)

There are 15 sets with 31 lines. For each one, **walk through** it with notes on the key moves, **try it from memory**, then **play on from there** against the computer. During a game, the name of the opening appears at the top of the board.

| Good first openings | Next openings | For experienced players |
| --- | --- | --- |
| Italian Game | Ruy Lopez | Sicilian Defense |
| Queen's Gambit | Scotch Game | King's Indian Defense |
| London System | Caro-Kann | Nimzo-Indian Defense |
| Stopping quick attacks | French Defense | English Opening |
| | Scandinavian Defense | King's Gambit |
| | | Famous traps |

## Play and practice

![Choosing an opponent on a phone, and quizzing yourself on a finished game on a laptop](docs/review.png)

**Five computer players**

| Player | What to expect |
| --- | --- |
| Pip | Just learning too. Often leaves pieces where you can take them. |
| Mabel | Friendly. Takes what you leave, but misses plans. |
| Otis | Steady. Looks a move ahead and knows some openings. |
| Juno | Sharp. Spots forks and pins, and knows her openings. |
| Magnolia | The hardest here. Thinks for a few seconds. |

- **Small games.** A pawns-only race, games with fewer pieces, and a full game with a head start.
- **Endings to finish.** Two rooks, a queen, one rook, or a single extra pawn.
- **Play a friend** with a link or a 4-letter code. You can offer a draw, ask to take a move back, or play again with colors swapped.
- **No clocks.** Every game waits for you.
- **Day and night looks.** It follows your device, or you can choose one in Settings.

It works on phones, tablets and computers. Tap or drag pieces, or use the arrow keys and Enter.

## Game recap

![A game recap on a laptop, with who was ahead and a list of better moves, and one of those moves on a phone](docs/recap.png)

When a game ends, press **See the game recap**. Pawn Up checks each of your moves and shows where another one was clearly better.

- **Your move beside the better one,** as a red and a green arrow, with what your move cost and what the better one does.
- **Play the better move** to see how the game could have gone on.
- **Who was ahead,** as a line through the game. Tap a dot to jump to that move.
- **Quiz yourself** instead, and find the better moves on your own.
- **Good moves you found,** so it isn't all mistakes.

Checking a long game takes up to half a minute, in your browser. The recap of your last game stays on the home page. It works for games with friends too.

## Install

You need Docker with Compose. The image runs on `amd64` and `arm64`. This downloads the [sample compose file](compose.example.yaml) and [settings file](.env.example), then starts the game:

```sh
mkdir pawnup && cd pawnup
curl -fsSL -o compose.yaml https://raw.githubusercontent.com/mstras/pawnup/main/compose.example.yaml
curl -fsSL -o .env https://raw.githubusercontent.com/mstras/pawnup/main/.env.example
docker compose up -d
```

Open `http://your-server:8237`.

<details>
<summary>Or paste this into a stack manager such as Dockhand or Portainer</summary>

```yaml
services:
  pawnup:
    image: ghcr.io/mstras/pawnup:latest
    container_name: pawnup
    restart: unless-stopped
    init: true
    ports:
      - "8237:8080"
    environment:
      PASSWORD: ""      # set this if the game is reachable from the internet
      PUID: 1000
      PGID: 1000
    volumes:
      - ./data:/data
    security_opt:
      - no-new-privileges:true
    mem_limit: 256m
```

</details>

To build it yourself, clone the repo and run `docker compose up -d --build`.

## Settings

These go in `.env`:

| Variable | Default | What it does |
| --- | --- | --- |
| `PAWNUP_PORT` | `8237` | Port on the host |
| `PAWNUP_PASSWORD` | none | One shared password for everyone. Set it if the game is reachable from the internet. |
| `PAWNUP_DATA` | `./data` | Where games between friends are saved |
| `PUID`, `PGID` | `1000` | User and group that own the data folder |

**Behind a reverse proxy,** allow WebSockets on `/ws`. Everything except games with friends works without them.

**Health check:** `GET /healthz` returns the version.

## Updating and backups

The sample compose file uses the `latest` image, so updating is one command:

```sh
docker compose pull && docker compose up -d
```

To stay on one version instead, change `latest` in `compose.yaml` to a release number, such as `0.1.0`.

What's saved where:

| What | Where |
| --- | --- |
| Games with friends | `tables.json` in the data folder. Games untouched for 60 days are removed. |
| Lesson progress, openings learned, settings, your game against the computer, and your last recap | Each person's own browser. They don't follow you to another device. |

To back up the server side, copy the data folder.

## Questions

**How strong is it?** Strong enough to challenge casual players. It uses its own small engine rather than Stockfish, so that it can explain its moves and stay MIT licensed. A strong club player will outgrow it.

**Is the guide always right?** It checks what it says against the board, but it only looks a limited number of moves ahead, so it can miss deep ideas.

**Does it send anything anywhere?** No. There are no accounts, analytics or outside services. Against the computer, the thinking happens in your browser.

**Can a friend use the guide against me?** Only if you allow it when you set up the game.

## Development

You need Node 20 or newer. There is no build step, and `ws` is the only dependency.

```sh
npm install
npm start     # http://localhost:8080
npm test
```

The tests check the rules against known positions, play through every lesson and opening, check what the guide says, and run games between friends.

| File | What's in it |
| --- | --- |
| `public/lessons.js` | Lessons and practice games, as plain data |
| `public/openings.js` | Openings, written as moves with notes |
| `public/shared/chess.js` | The rules, used by both the page and the server |
| `public/shared/ai.js` | The computer players |
| `public/shared/coach.js` | The guide's explanations |
| `public/app.js` | The screens |
| `server/` | Web server and games with friends |

### Add an opening

Openings are text. Add a line like this to `public/openings.js`, and `npm test` will tell you if any move isn't legal:

```js
{ name: 'The quiet way', text: `e4 {Take space in the center.} e5 Nf3 {Attack the pawn.} Nc6 Bc4`, end: 'What to do next.' }
```

## The pieces

![All six pieces in both colors](docs/pieces.png)

The set was drawn for Pawn Up and is covered by the same license as the code.

## License

Code and piece drawings: [MIT](LICENSE). Fonts, Bagel Fat One and Hanken Grotesk: SIL Open Font License 1.1.

Pawn Up is a sibling of [Two Bam](https://github.com/mstras/twobam), which teaches American mahjong the same way.
