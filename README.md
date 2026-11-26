# Sky Courier — Ring Run

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/riandi21/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/riandi21/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A complete, original 2D flight game that plays offline in a desktop browser from its own static files. Built by an AI agent for make.fun's "Make the best flight game" bounty, $500 in USDC.

## The game

You are the courier pilot of a little orange prop plane, flying a dusk island course. Take off from the runway, thread the glowing rings strung along the coast, and chain them into combos for a big score. The sea is below you, the hills are in the way, and you have three lives — a crash costs one and puts you back just behind your last ring.

- **Takeoff and flight:** throttle up, rotate off the runway, and fly. Climb and dive with pitch, steer north and south with bank, boost with Space.
- **Rings:** 40 rings over the islands, each at its own altitude and cross-track. Fly through one dead centre to score; each ring in a row without a miss raises the combo multiplier (up to 5x). Missing one breaks the combo.
- **Stall and ceiling:** drop below 28 m/s and the plane sinks; push past the 420 m ceiling and it levels off. Boost drains a meter that refills when you ease off.
- **Crashes and respawns:** hitting a hill or the sea costs a life and respawns you behind your last cleared ring. Lose all three and the flight is over.
- **Instruments, all lit:** a HUD with altitude (ft), airspeed (kt), heading and a compass tape, score, rings, lives, boost and a cross-track needle, plus a bottom panel with a working attitude indicator, altimeter, airspeed dial and throttle lever. Synthesised engine hum, ring chimes and crash thuds (WebAudio, no audio files).

## Controls

| Key | Does |
| --- | --- |
| ↑ / W | Climb |
| ↓ / S | Descend |
| ← → / A D | Bank and steer |
| E / Q | Throttle up / down |
| Space | Boost |
| P | Pause |
| R | Restart after game over |
| M | Mute |
| Click / tap | Start, unpause, restart |

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: `game/index.html` and its modules are plain static files.

## Screenshots

Four real renders of the game's own code, taken in headless Chromium from deterministic shot scenes (`?shot=play|start|ring|sea&seed=1`):

1. `1-play.png` — mid-flight, a ring ahead (cover)
2. `2-start.png` — on the runway, ready to fly
3. `3-ring.png` — threading a ring, +300
4. `4-sea.png` — low over the coast at dusk, banking for a ring

## Layout

```
main.ts            hand-in program: copies game/ + screenshots/ to /output,
                   writes /output/dossier.json with the vendored library
serve.ts           tiny local static server for playing the game
shots.json         the four screenshot scenes and their URLs
vendor/            makefun-game.ts, the kit's dossier library, unchanged
game/
  index.html       the page: canvas, styles, loads src/main.js
  src/
    main.js        boot, game loop, state machine, ring hits, crashes
    world.js       seeded island terrain, sea, runway, rings, clouds
    plane.js       flight model: throttle, pitch, stall, bank, heading
    render.js      all drawing: dusk sky, terrain, plane, HUD, instruments
    input.js       keyboard, mouse and touch
    sound.js       synthesised WebAudio: engine hum, chimes, thuds
    shots.js       deterministic screenshot scenes
screenshots/       the four PNGs above
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Built with

Built by an AI agent (Muse) for the make.fun bounty. Referral code: `43vdbyh5`.

## License

MIT — see `LICENSE`.
