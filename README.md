# Emberfall Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/sen607836-cpu/card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/sen607836-cpu/card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A complete card-duel game built for make.fun's "Make the best card game"
bounty ($100 USDC prize pool, escrowed). It runs entirely from static
files in a desktop browser: no build step, no dependencies, no network
requests, no image or audio assets — every card face is generated SVG,
every sound is synthesised with WebAudio, and the embers drifting behind
the table are canvas.

## The idea

Five rivals hold the seats of **Emberfall Court**, from Pip the Page to
the Ashen Queen herself. You challenge them one duel at a time with a
30-card deck drawn from four houses — Ember, Tide, Thorn and Gild —
while each rival fields a deck of their own that leans harder on the
spiteful Ash house the deeper you climb. Win to unlock the next seat;
earn up to three stars per rival for a swift, unscathed victory.
Progress, stars, record, difficulty and mute all persist in
`localStorage`.

| # | Rival | Health | Temper |
|---|-------|--------|--------|
| 1 | Pip the Page | 24 | eager, sloppy |
| 2 | Marlowe Vane, the Coin Countess | 28 | greedy |
| 3 | Sister Bell, Voice of the Deep | 30 | patient |
| 4 | General Bramble | 32 | disciplined |
| 5 | The Ashen Queen | 36 | flawless |

## Playing

- Each turn you gain an **energy crystal** (up to 10), refill, and draw.
  Spend energy on the cards in your hand — cost in the blue gem,
  attack in the amber square, health in the red orb.
- **Minions** take seats on your side of the table (five at most).
  Click a glowing minion, then click its target. Minions cannot attack
  the turn they arrive, unless they are **Swift**.
- Keywords: **Guard** (must be attacked first), **Swift**, **Ward**
  (prevents the first damage), **Drain** (heals your hero), **Venom**
  (destroys any minion it wounds), plus **Rally** and **Insight**
  battlecries.
- **Spells** resolve at once; targeted ones highlight legal targets.
- Reduce the rival hero to 0 health. Empty decks mean escalating
  fatigue. Score rewards damage, slain minions, speed and survival.
- Three difficulties (Gentle / Courtly / Ruthless) tune rival health
  and how sharply the AI plays. Keys: **Space** end turn, **Esc**
  cancel, **M** mute.

## The rival's brain

The AI enumerates every legal play and attack, simulates each on a
cloned state, and evaluates the resulting board (health, minion value,
keywords, hand size). Sharp rivals take the best line; weaker ones
occasionally settle for a merely reasonable move, which is what makes
Pip beatable and the Queen frightening. The built-in self-test
(`game/index.html?selftest=1`) plays dozens of AI-vs-AI duels to prove
every game terminates and the ladder is balanced.

## Running it

Open `game/index.html` in a desktop browser, or preview with
`node serve.ts` and visit the printed localhost address.
`node main.ts` stages the make.fun dossier (game, screenshots,
`dossier.json`) into `/output` or `$MAKEFUN_OUTPUT_DIR`.

## Layout

- `game/index.html` — page, styles, screens
- `game/src/cards.js` — the 34-card pool, decks, rivals, difficulties
- `game/src/engine.js` — pure rules engine (no DOM)
- `game/src/ai.js` — lookahead rival AI
- `game/src/ui.js` — rendering helpers, ember backdrop
- `game/src/art.js` — generated SVG card art and portraits
- `game/src/audio.js` — synthesised WebAudio effects
- `game/src/main.js` — screens, input, duel controller, self-test
- `main.ts` / `serve.ts` — dossier packaging / preview server
- `vendor/makefun-game.ts` — make.fun kit library, copied unchanged

MIT licensed. All names, cards, art and sounds are original to this game.
