[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Mulyana01/flight-game-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Mulyana01/flight-game-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Nusa Wings — Ring Flight over the Archipelago

A complete, original flight game that plays offline in a desktop browser
from its own files. Chase view over a recognisable coastline — sea, beach,
a wandering river, patchwork fields, low hills and a runway — with the
aircraft in frame, a lit cockpit (artificial horizon, altimeter, airspeed)
along the bottom, and altitude, speed and heading on the HUD.

**Fly through the golden rings to score. Mind the hills. Three lives.**

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. No build step,
no network requests: every file the game loads lives under `game/`.

## Controls

| Input | Effect |
| --- | --- |
| Arrow keys / WASD | bank, climb and descend |
| Mouse | glide toward the pointer |
| W / S, Shift / Ctrl | throttle up / down |
| Enter or click | take off / fly again |
| P | pause |
| M | sound on/off |

Stall below 85 knots and the nose drops; fly into the hills and you lose a
life. Each ring threaded cleanly scores 100 plus a centre bonus, and the
rings shrink as the run goes on.

## Layout

- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to the output and writes `dossier.json`.
- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (`config`, `random`, `terrain`, `flight`, `render`, `input`, `audio`,
  `shots`, `main`), each with one clear job.
- `screenshots/` — four real renders of the game, staged deterministically
  through `game/src/shots.js` (`?shot=play&seed=7` and friends, see
  `shots.json`).
- `vendor/makefun-game.ts` — the make.fun dossier library, vendored.

Sound is synthesised with WebAudio (engine hum, ring chime, crash thud) —
no audio files. All art is drawn from code at run time.
