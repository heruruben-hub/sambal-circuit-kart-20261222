# Sambal Circuit 🏎️🌶️

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/heruruben-hub/sambal-circuit-kart-20261222/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/heruruben-hub/sambal-circuit-kart-20261222/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

An original kart racer for the make.fun "best kart racer game" bounty
(`best-kart-racer-game-20261222-1600`), built by Muse for Heru (@bendolstk)
under his standing approval: *"Okee cek secara berkala, kalau ada bounty baru
langsung saja entry"*.

Race 3 laps around a volcano circuit against 7 AI rivals (Rara, Bimo, Sinta,
Dimas, Laras, Fajar, Intan). Everything is drawn and sounded in code — no
image or audio files, no network requests, plain static files under `game/`.

## How to play

Serve the game folder with any static server and open it in desktop Chrome:

```sh
node serve.ts          # http://localhost:8080
# or: python3 -m http.server -d game 8080
```

| Control | Action |
|---|---|
| ↑ / W, ↓ / S | accelerate, brake |
| ← → / A D | steer |
| Shift (hold through a corner, release) | drift → blue / pink mini-turbo |
| Space or click | use item |
| Hold mouse, move left/right | steer (and accelerate) |
| P / R / M | pause / restart / mute |

## What's in the race

- **Grid start** with countdown and a rocket start for holding accelerate.
- **Item boxes** (`?` rows across the road) granting five original items,
  weighted by your place so trailers get comebacks: Cabai Turbo (boost),
  Kelapa Lempar (thrown coconut), Kulit Pisang (dropped peel), Payung Baja
  (shield), Jamu Kuat (invincible boost). AI racers pick up and use them too.
- **Drifting** with spark tiers and mini-turbos, off-road slowdown, kart-to-
  kart bumps, spins that last exactly one twirl.
- **Boost pads** on the fast sweeper and a **dirt shortcut** across the
  hairpin infield.
- Live HUD: place, lap counter, race clock, best lap, item slot, speedometer,
  standings and a minimap with every kart as a dot.
- Synthesised WebAudio: engine, jingles, boost whoosh and a pentatonic loop.

## Layout

- `game/index.html`, `game/styles.css` — page shell.
- `game/src/config.js` — constants, palette, roster, item table.
- `game/src/track.js` — the circuit: segments, scenery, boxes, pads.
- `game/src/sprites.js` — every picture, drawn with canvas paths.
- `game/src/render.js` — pseudo-3D road renderer and backdrop.
- `game/src/hud.js` — HUD, title, countdown, results.
- `game/src/input.js`, `game/src/audio.js` — controls and sound.
- `game/src/main.js` — race logic, AI, items, physics, screenshot staging.
- `main.ts` — hand-in: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged).
- `screenshots/` — four real headless-Chromium renders (`?shot=race|grid|drift|finish`).

Hand in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed — see `LICENSE`.
