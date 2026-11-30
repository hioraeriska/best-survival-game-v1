[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/hioraeriska/best-survival-game-v1/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/hioraeriska/best-survival-game-v1/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberfall Vale — a survival game

Wren the forager is alone in a wooded vale with one job: **survive five days**.
Gather wood, stone and berries by daylight, raise a campfire and spike walls
before dark, and keep the fire fed — because at night the shadewolves wake,
and the cold bites anyone caught far from the flames.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no install.

| Key | Action |
| --- | --- |
| WASD / arrows | Move Wren |
| Mouse | Aim (and click to attack) |
| E | Gather wood / stone / berries, stoke a nearby fire |
| Click / Space | Swing the spear |
| 1 | Build a campfire (5 wood, 3 stone) |
| 2 | Build a spike wall (4 wood) |
| 3 | Light a torch (2 wood) |
| Q | Eat a berry (+hunger, +health) |
| R | Play again after the end |

## The loop

- **Day:** chop trees, mine rocks, pick berries. Hunger always falls; a full
  belly slowly heals.
- **Dusk:** build. A campfire's light is the one place shadewolves will not
  enter; spike walls slow them down.
- **Night:** wolves hunt in packs, and the cold drains health away from a
  lit fire. Stoke the fire with wood (E) or it goes out.
- **Dawn:** the pack scatters. Survive to the dawn of day 6 and the vale
  is yours.

Rain sometimes rolls in — it hurries a fire's fuel down and makes the
wolves bolder. Every world is seeded, so the vale you learn is the vale
you play.

## Files

- `game/` — the game itself: `index.html` plus `src/` (config, world,
  player, enemies, crafting, rendering, sound, input, screenshot scenes).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with the kit's
  `buildDossier`.
- `screenshots/` — four real renders of the game's own code: midday
  gathering, a night at the campfire, a built camp, and a rainy dawn fight.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
