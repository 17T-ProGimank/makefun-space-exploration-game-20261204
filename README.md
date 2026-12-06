# EMBERWAKE — Chart the Cinder Reach

[![Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Built with [make.fun](https://make.fun/r/m4psg5rh) — referral code m4psg5rh

An original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no network requests, no libraries, vanilla canvas JavaScript with WebAudio bleeps generated in code.

## The game

Twenty-four worlds drift in a storm-swept Reach. Your ship, the **SS Emberwake**, has 30 sols to **chart 18 of 24 worlds, light the 8 lantern beacons, salvage 5 lost derelicts and dig up the 3 Old Relics** — then file the chart at Port Cinderhome before the clock runs out.

- **Fly with inertia.** Thrust burns fuel, and the ship keeps drifting when the engine is off — every burn is a decision about where the drift will carry you. The ringed gas giant **Cindral** bends every nearby course: plot past it and the slingshot pays 40% of your fuel.
- **Storm weather moves.** Four storm cells drift across the Reach and shift every sol. Flying through one chews hull and burns extra fuel — route around them, or fit storm shielding and ride them out.
- **Scan to chart.** Close in and press **E**: a scan ring fires, the world's resource, rarity and ember yield reveal, and the survey fee (+30 cr) lands in your account.
- **Salvage the lost.** Six derelicts drift the Reach — **E** near one strips it for credits and ember.
- **Light the lantern chain.** Eight unlit beacons wait in the dark. Press **B** near one to light it (+25 cr each); a lit chain marks the safe lanes home.
- **Land the rover.** Press **L** on a landable world to drop to the surface, drive the rover across procedurally generated terrain, and dig samples (**S**, +6 cr each, 40 to fill the Guild contract) — including three relics (+150 cr each) that hum beneath the ground.
- **Guild contracts pay for progress.** Chart the Reach (250 cr), light the chain (200 cr), salvage the lost (200 cr), recover the relics (300 cr), run the samples (250 cr) — payouts land when you file.
- **Port Cinderhome is home and depot.** Dock with **E** to refuel, repair hull, buy refits — extended tank (+40 fuel, 250 cr), storm shielding (halves storm damage, 200 cr), long-range scanner (2× scan range, 180 cr), rover treads (faster rover, +1 sample per node, 150 cr) — or file the chart. Filing with 18+ worlds charted wins, graded S/A/B/C by credits earned; filing early is a lesser ending, and letting the 30-sol clock run out loses the expedition.
- **The discovery log and the codex keep score.** Charted worlds, lit beacons, salvaged derelicts, relics, samples and every find are narrated in the log beside the contracts board, and a minimap tracks the whole Reach — worlds, storms, beacons and your ship.

## How to play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. Each load deals a fresh sector; `?seed=N` fixes it, `?shot=start|play|rover|end&seed=1` stages the four screenshot scenes, and `?selftest=1` runs the twelve built-in headless checks (sector, fly, scan, dock/refuel, rover land/sample, salvage, beacon, storm, file, clock expiry) and reports the result in the page title.

## Controls

| Key / mouse | Action |
| --- | --- |
| W / ↑ | Thrust (orbit) / hop (rover) |
| A D / ← → | Steer (orbit) / drive (rover) |
| S / ↓ | Brake (orbit) / dig sample or relic (rover) |
| Click a world | Plot a course (ETA + fuel estimate, slingshot read-out) |
| E | Scan a world in range / dock at Port Cinderhome / salvage a derelict |
| L | Planetfall — land the rover on a landable world in range |
| B | Light a lantern beacon in range |
| Q / Esc | Lift off from the surface (rover) |
| Esc | Undock (when docked at Port Cinderhome) |
| P | Pause |
| M | Mute / unmute sound |
| Enter / Space | Begin the expedition (title screen) / fly again (end screen) |
| Mouse (depot buttons) | Refuel, repair, buy refits, file the chart, undock |
| Mouse (end screen) | Fly the Reach again |

## Layout

- `game/index.html` — page, canvas, HUD DOM, loads the modules.
- `game/src/config.js` — constants, palette, world table, contracts, refits.
- `game/src/random.js` — seeded RNG and sector helpers.
- `game/src/sector.js` — sector generation (24 worlds, 6 derelicts, 8 beacons, 4 storms) and expedition state.
- `game/src/flight.js` — ship physics, gravity assist, storm drift, course plotter.
- `game/src/actions.js` — scan, dock, salvage, beacon, landfall, rover harvest, relics, filing.
- `game/src/render.js` — canvas drawing: Reach star map, storms, ship, rover surface, minimap.
- `game/src/input.js` — keyboard and mouse, course plotting.
- `game/src/sound.js` — WebAudio bleeps generated in code.
- `game/src/main.js` — game loop, HUD, contracts + log, depot/end overlays, shot states, self-test.
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.
- `serve.ts` — serves `game/` on http://localhost:8080.
- `vendor/makefun-game.ts` — vendored make.fun dossier library (copied unchanged from the kit).
- `shots.json` — the four screenshot scenes (`?shot=start|play|rover|end&seed=1`).
- `screenshots/` — four real renders of this game's own code (1280×800 each).
- `methodology.md` — design, balance and verification notes.

## Verified locally

- `?selftest=1`: **12/12 checks pass** (sector, fly, scan, dock/refuel, rover land/sample, salvage, beacon, storm, file, clock expiry).
- `main.ts` run twice into separate output dirs: **byte-identical outputs** (`diff -r` clean).
- `dossier.json`: 576,968 bytes (cap 1,572,864 bytes) — `buildDossier` wrote it with no refusal.
- Screenshots: 4 JPEGs 1280x800 — 1-start.jpg 107,778 B, 2-play.jpg 102,256 B, 3-rover.jpg 79,015 B, 4-end.jpg 80,631 B.
- `serve.ts`: serves `game/index.html` at `/` (HTTP 200, `text/html`), module files at 200, missing paths at 404, path traversal refused.

## License

MIT — see [LICENSE](LICENSE).
