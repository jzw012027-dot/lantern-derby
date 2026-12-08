# lantern-derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/jzw012027-dot/lantern-derby/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/jzw012027-dot/lantern-derby/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Lantern Derby** is a complete two-team soccer game that plays offline in a desktop browser from its own static files. Lantern Athletic (amber, your side) meet Harbor XI (teal) over two halves that run to a 90:00 clock: a marked pitch with two goals, six-a-side teams with a goalkeeper each, passing, pressing, tackles, stamina, lofted shots that rise over the keeper, corners, throw-ins, goal kicks, a scoreboard and a crowd that erupts when the ball crosses the line. The match always ends — full time brings the result and the match stats.

Play it: WASD or the arrow keys move your ringed player, X passes, Space (or a mouse click toward goal) shoots, Shift sprints and drains stamina, C switches player, P pauses.

The game's own code is split by job under `game/src/` — `match.js` runs the phases, the clock and the restarts; `players.js` holds the formations and every computer player's decisions; `ball.js` is the ball and its height; `render.js` draws the pitch, the crowd and the scoreboard; `audio.js` synthesises every sound, so no file is ever fetched.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Hand it in (what the grader runs): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` writes `out/dossier.json` beside copies of `game/` and `screenshots/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
