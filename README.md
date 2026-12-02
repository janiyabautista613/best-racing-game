[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/janiyabautista613/best-racing-game/rank.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/janiyabautista613/best-racing-game/reward.svg)](https://make.fun/competitions/best-racing-game-20261202-2000)

# Sunset Slipstream

A complete, original 2D top-down racing game for the
[best racing game bounty](https://make.fun/competitions/best-racing-game-20261202-2000).
Three laps around a sunset desert circuit against three rival drivers, with
boost pads, oil slicks, tyre stacks, drifting, lap timing and a graded result.

## Play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). No network request is made; every file the game loads
lives under `game/`.

- **WASD / arrow keys** — drive (up accelerates, down brakes/reverses)
- **SPACE** — handbrake drift
- **P / Esc** — pause, **R** — restart, **M** — mute, **ENTER** — start
- Mouse: click START RACE / RACE AGAIN.

## The race

- 3 laps of the Sunset Circuit, 4 drivers (you in sunset orange #7)
- Lap counter, live position, speed readout, race clock, best lap, minimap
- Boost pads launch you; oil slicks spin you; the wall and tyre stacks punish
  wide lines; off-track sand drags you down
- Rivals brake for corners, cut to the apex and rubber-band to keep the field
  close; finish order, lap times and an S/A/B/C grade on the results screen
- Synthesised WebAudio engine, countdown, boost and fanfare — no audio files

## Screenshots

`?shot=start|race|boost|finish` stages a real race frame (the autopilot
drives the player), so every screenshot is a render of the game's own code;
`shots.json` lists them. See `screenshots/`.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, stdlib only)
- `game/index.html` + `game/src/` — the game, split one job per file:
  `config` (track + cars), `track` (spline + progress), `car` (physics),
  `ai` (rival drivers), `race` (laps + results), `render` (all drawing),
  `particles`, `input`, `audio`, `shots` (screenshot scenes), `main`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `serve.ts` — a tiny static server for local playtesting

## License

MIT — see `LICENSE`.
