# Lanternfall Tactics

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ellenhuang-makefun/lanternfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ellenhuang-makefun/lanternfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

Competition link: https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600

A complete, original turn-based tactics game that runs offline in a desktop
browser from static files. One night, one river village, five lantern keepers
against a shadow pack of wolves, gloom archers, a thorn brute and Varg the
Hollow.

## How to play

Open `game/index.html` in a desktop browser. No build step, no network.

- Click a keeper: **blue tiles** are movement, **red tiles** are attack range.
  Each keeper moves once and acts once per round, in any order.
- Hover an enemy to read the **combat forecast**: damage, hit chance, the
  enemy's HP after the strike, and its counterattack.
- Every keeper has a skill on a cooldown (Q): Arc Slash, Lantern Volley,
  Fireball (3x3, friendly fire), Piercing Charge and Radiance.
- Terrain matters: forest gives +2 defense and evade, hills extend archer
  range, and the river can only be crossed at the stone bridge and the ford.
- Wolves hunt the village houses. If the village HP reaches zero, or every
  keeper falls, the night is lost. Defeat the whole pack to win — and watch
  for reinforcements in round 4 and Varg's howl at half health.

Keyboard: WASD/arrows move the cursor, Enter confirms, Tab cycles keepers,
Q skill, E end turn, Esc cancels, M mutes. Sound is synthesized with
WebAudio; all art is drawn with canvas code. No assets, no libraries.

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`:
  `data.js` map and roster, `engine.js` rules/AI/bot, `render.js` canvas
  drawing, `audio.js` synthesized sound, `main.js` input and phase flow)
- `screenshots/` — four real renders of the game
- `main.ts` — Node 22 hand-in program; copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` via `vendor/makefun-game.ts`

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Built for the make.fun bounty above.
