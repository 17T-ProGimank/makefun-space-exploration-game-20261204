# LUMENWAKE — Chart the Starless Reach

[![Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Built with [make.fun](https://make.fun/r/m4psg5rh) — referral code m4psg5rh

An original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no network requests, no libraries, vanilla canvas JavaScript with WebAudio bleeps generated in code.

## The game

Twelve worlds drift in the Starless Reach, and three vaults hum somewhere between them. Your ship, the **SS Lumenwake**, has one job: **chart at least 9 of 12 worlds, light the 6 lantern beacons, open the 3 vaults, and file the chart at Port Halcyon before Sol 24 runs out** (one sol is 20 seconds, so the whole expedition is about 8 minutes).

- **Fly with inertia.** Thrust burns fuel, and the ship keeps drifting when the engine is off — every burn is a decision about where the drift will carry you. A gravity assist from the ringed gas giant **Marrow** flings you onward for free, and bending a plotted course past Marrow cuts the fuel estimate by 40% (a slingshot).
- **Skim Marrow to refuel.** Dip into the giant's upper air to scoop ember gas straight into the tank — but heat climbs while you skim, and overheating past 100° hurts the hull.
- **Warp gates span the Reach.** Two ancient gates, Aureline and Meridian, jump you across the map for 8 fuel (4 with the Gate Tuner refit) — the cheapest way to the far side, if you can reach a gate.
- **Ping the vaults.** Press **X** and the scanner answers with a bearing and a distance to the nearest hidden vault. Follow the arrow, open it with **E**, and an Old Relic (+150 cr) is yours.
- **The Ember Tide surges.** Every sixth sol the tide surges: ember yields double, but the storms hit half again as hard. A surge is the time to chart far and fast — or to hide.
- **Scan to chart.** Close in and press **E**: a scan ring fires, the world's resource, rarity and discovery reveal, and the survey fee (+30 cr) lands in your account.
- **Land the rover.** Press **L** on a landable world to drop to the surface, drive the rover across procedurally generated terrain, and dig samples (**S**, +6 cr each, 30 to fill the Guild contract). Marrow has no surface to land on: skim it instead.
- **Light the lantern chain, salvage the lost.** Beacons (**B**, +25 cr each) mark safe lanes; derelict wrecks (**E**, +55–80 cr and +4 ember each) pay for the salvage run.
- **Guild contracts pay for progress.** Chart the Reach (250 cr), light the chain (200 cr), salvage the lost (200 cr), open the three vaults (300 cr), deliver 30 samples (250 cr) — the contract board tracks all five, and the payout lands when you file.
- **Port Halcyon is home and depot.** Dock with **E** to refuel (0.5 cr per unit), repair the hull, buy refits — extended tank (+40 fuel, 250 cr), storm shielding (halves storm damage, 200 cr), long-range scanner (2× scan range, 180 cr), rover treads (faster rover, +1 sample per dig, 150 cr), gate tuner (warp costs 4 fuel, 220 cr) — or file the chart. Filing with 9+ worlds charted wins, graded S/A/B/C by credits earned; filing early with a partial chart is a lesser ending, and letting the 24-sol clock run out, or losing the hull, fails the expedition.
- **The codex keeps score.** Press **C**: charted worlds, opened vaults and fitted refits are all listed in one place, next to the discovery log that narrates every find.

## How to play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. Each load deals a fresh sector; `?seed=N` fixes it, `?shot=start|play|rover|end&seed=1` stages the four screenshot scenes, and `?selftest=1` runs the fifteen built-in headless checks (sector, fly, scan, dock, refuel, rover land/sample, salvage, beacon, storm, warp, ping, scoop, filing, clock expiry) and reports the result in the page title.

## Controls

| Key / mouse | Action |
| --- | --- |
| W / ↑ | Thrust (orbit) / hop (rover) |
| A D / ← → | Steer (orbit) / drive (rover) |
| S / ↓ | Brake (orbit) / dig a sample (rover) |
| Click a world | Plot a course (ETA + fuel estimate, slingshot read-out) |
| E | Scan a world in range / dock at Port Halcyon / open a vault in range |
| L | Planetfall — land the rover on a landable world in range |
| B | Light a lantern beacon in range |
| X | Ping the scanner — bearing and distance to the nearest hidden vault |
| G | Warp through a gate in range |
| C | Open / close the codex |
| Q / Esc | Lift off from the surface (rover) |
| Esc | Undock (when docked at Port Halcyon) |
| P | Pause |
| M | Mute / unmute sound |
| Enter / Space | Begin the expedition (title screen) |
| Mouse (depot buttons) | Refuel, repair, buy refits, file the chart, undock |
| Mouse (end screen) | Fly the Reach again |

## Layout

- `game/index.html` — page, canvas, HUD DOM, loads the modules.
- `game/src/config.js` — constants, palette, world table, contracts, refits.
- `game/src/random.js` — seeded RNG and helpers.
- `game/src/sector.js` — sector generation and expedition state.
- `game/src/flight.js` — ship physics, gravity assist, storms, course plotter, clock.
- `game/src/actions.js` — scan, dock, salvage, beacon, landfall, rover harvest, warp, ping, vaults, filing.
- `game/src/render.js` — Reach star map, storms, ship, rover surface, minimap.
- `game/src/input.js` — keyboard and mouse.
- `game/src/sound.js` — WebAudio bleeps generated in code.
- `game/src/main.js` — game loop, HUD, depot/end overlays, shot states, self-test.
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.
- `serve.ts` — serves `game/` on http://localhost:8080.
- `vendor/makefun-game.ts` — vendored make.fun dossier library (copied unchanged from the kit).
- `shots.json` — the four screenshot scenes (`?shot=start|play|rover|end&seed=1`).
- `screenshots/` — four real renders of this game's own code (1280×800 each).

## Verified locally

- `main.ts` run twice into separate output dirs: **byte-identical outputs** (`diff -r` clean).
- `dossier.json`: 558,740 bytes (cap 1,572,864 bytes) — `buildDossier` wrote it with no refusal.
- Screenshots: 4 JPEGs 1280x800 — 1-start.jpg 95,909 B, 2-play.jpg 104,908 B, 3-rover.jpg 85,982 B, 4-end.jpg 66,990 B.
- `serve.ts`: serves `game/index.html` at `/` (HTTP 200, `text/html`), module files at 200, missing paths at 404, path traversal refused.
- Self-test (`?selftest=1`): **15/15 checks pass**.

## License

MIT — see [LICENSE](LICENSE).
