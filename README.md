[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
# Striker Cup — five-a-side football

[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/mehrshad22020/soccer-game-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/mehrshad22020/soccer-game-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A fast five-a-side football game in the browser: **Ember Foxes** (red, you) against **Azure Sharks** (blue). One 90-second match, most goals wins.

## How to play

| Key | What it does |
| --- | --- |
| WASD / arrow keys | Move the player with the yellow arrow |
| Space | Shoot at the goal you are attacking |
| X | Pass to the furthest-forward teammate |
| Shift | Sprint — drains stamina, so use it in bursts |
| Tab / Q | Switch to another outfield player |
| Click the pitch | Run the controlled player to that spot |
| Enter | Kick off |
| R | Rematch after full time |

The player nearest the ball is yours automatically; the rest of your team is driven by the game's own pressing and passing AI. Shots rise and dip, keepers dive, and tired players jog. The clock runs 90 seconds, standing in for a 90-minute match — the board shows the minute.

## What is inside

- **game/src/** — the game itself, plain JavaScript modules, no dependencies: `config.js` (teams, pitch, numbers), `utils.js` (seeded random), `physics.js` (ball and player movement), `tactics.js` (team AI and goalkeeping), `match.js` (kickoff, goals, restarts, the clock), `paint.js` (canvas rendering), `controls.js` (keyboard and mouse), `sounds.js` (synthesized whistle, kick and crowd), `scenes.js` (staged screenshot scenes), `boot.js` (the loop).
- **game/index.html** — the page that loads it.
- **main.ts** — the submission entry point: copies `game/` and `screenshots/` into `/output` and writes `dossier.json` through the kit's `buildDossier`.
- **serve.ts** — a tiny local static server for play-testing (`node serve.ts`, then open http://127.0.0.1:8080/).
- **shots.json** — the four staged screenshots and their URLs.

## Play it locally

```sh
node serve.ts
# open http://127.0.0.1:8080/ in a browser
```

Screenshots are staged with `?shot=kickoff|play|goal|end&seed=1` — each one is the game running for real, set up at a reachable moment of the match.

## License

MIT — see `LICENSE`.
