# STARFALL SURVEY

[![Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Built with [make.fun](https://make.fun/r/m4psg5rh) — referral code m4psg5rh

An original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no network requests, no libraries, vanilla canvas JavaScript with WebAudio bleeps generated in code.

## The game

Nine uncharted worlds orbit the Kestrel Reach. Your ship, the **SS Wayfinder**, has one job: **survey 6 of 9 worlds and bring the charts home to Starfall Station before the 7-minute mission clock runs out.**

- **Fly with inertia.** Thrust burns fuel, and the ship keeps drifting when the engine is off — every burn is a decision about where the drift will carry you. A velocity vector shows where you are actually going.
- **Survey to earn.** Reach orbit range and press **E** to scan: a scan ring fires, the planet's resource and survey value reveal, and the discovery log records it.
- **Dock and harvest.** Fly in close and press **F** to dock; the harvest ticks in over a few seconds and raises your ore and credits.
- **Discoveries change the next move.** A relic find on Nyxara unlocks a long-range scan. Thalassa's ice refuels cheaply (5 credits instead of 15). Maelstrom's storm strips fuel from any ship that lingers.
- **Fuel and time make a route a decision.** Click a planet to plot a course and see the ETA and fuel estimate before you commit. Run dry and you drift — a rescue tow costs 40 credits.
- **The HUD tells the whole story at a glance:** fuel gauge, credits and ore, mission clock, worlds surveyed, the discovery log, a galaxy minimap, and a contextual action prompt.

## How to play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. Each load deals a fresh galaxy; `?seed=N` fixes it, and `?shot=start|play|end&seed=1` stages the three screenshot scenes.

## Controls

| Key / mouse | Action |
| --- | --- |
| W / ↑ | Thrust |
| A D / ← → | Steer |
| Hold mouse | Fly toward the cursor |
| Click a planet | Plot a course (ETA + fuel estimate) |
| E | Scan a planet in range |
| F | Dock / undock and harvest |
| R | Refuel (station 15 cr / 30 fuel, Thalassa ice 5 cr) |
| G | Rescue tow when out of fuel (40 cr) |
| P / Esc | Pause |
| T | Restart |
| Enter / Space | Launch / fly again |

## Layout

- `game/index.html` — page, canvas, HUD DOM, loads the modules.
- `game/src/config.js` — constants, planet table, tuning.
- `game/src/random.js` — seeded RNG and galaxy generation.
- `game/src/world.js` — galaxy state, ship physics, mission rules, discovery log.
- `game/src/input.js` — keyboard and mouse, course plotting.
- `game/src/render.js` — canvas drawing: stars, planets, ship, effects, minimap.
- `game/src/scan.js` — scan, dock, harvest, refuel and rescue mechanics.
- `game/src/sound.js` — WebAudio bleeps generated in code.
- `game/src/main.js` — game loop, HUD updates, shot states, state machine.
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.
- `screenshots/` — three real renders of this game's own code (1280×800 each).

## Verified locally

- `main.ts` run twice into separate output dirs: **byte-identical outputs** (`diff -r` clean).
- `dossier.json`: **376,433 bytes** (cap 1,572,864).
- Screenshots: `1-start.jpg` 79,664 B, `2-play.jpg` 94,220 B, `3-end.jpg` 61,609 B — all 1280×800 JPEGs, each under the 256 KiB cap.
- Headless play-test: all three `?shot=` scenes render with no console errors, and a normal load shows the title screen over a live galaxy. A scripted simulation flew, scanned, docked, harvested, refuelled, survived a storm drain, completed the mission by returning home, and failed cleanly on clock expiry.

## License

MIT — see [LICENSE](LICENSE).
