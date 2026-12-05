# GLOAMREACH — Chart the Ember Tide

[![Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/17T-ProGimank/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

Built with [make.fun](https://make.fun/r/m4psg5rh) — referral code m4psg5rh

An original space exploration game for the [make.fun best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). It runs offline in a desktop browser from static files — no network requests, no libraries, vanilla canvas JavaScript with WebAudio bleeps generated in code.

## The game

Eight uncharted worlds drift in the Ember Tide sector. Your ship, the **SS Ember Kite**, has one job: **chart at least 6 of 8 worlds and file the chart at Port Gloam before Sol 24 runs out** (one sol is 20 seconds, so the whole expedition is about 8 minutes).

- **Fly with inertia.** Thrust burns fuel, and the ship keeps drifting when the engine is off — every burn is a decision about where the drift will carry you. A gravity assist from the ringed gas giant **Veskara** flings you onward for free, and bending a plotted course past Veskara cuts the fuel estimate by 40% (a slingshot).
- **Skim Veskara to refuel.** Dip into the giant's upper air to scoop ember gas straight into the tank — but heat climbs while you skim, and overheating past 100° hurts.
- **Scan to chart.** Close in and press **E**: a scan ring fires, the world's resource, rarity and discovery reveal, and the survey fee (+25 cr) lands in your account.
- **Land the rover.** Press **L** on a landable world to drop to the surface, drive the rover across procedurally generated terrain, and collect samples (**S**, +6 cr each, 40 to fill the Guild contract) — including three relics (+150 cr each) that hum beneath the ground on Durnholt, Selmara and Halcyon Drift. Gas giant Veskara has no surface to land on: skim it instead.
- **Guild contracts pay for progress.** Chart the sector (200 cr), recover 3 relics (300 cr), deliver 40 samples (250 cr) — the contract board tracks all three, and the payout lands when you file.
- **Port Gloam is home and depot.** Dock with **E** to refuel (0.6 cr per unit), buy refits — extended tank (+40 fuel, 250 cr), heat sinks (halve scoop heat, 200 cr), long-range scanner (2× scan range, 180 cr) — or file the chart. Filing with 6+ worlds charted wins; filing early with a partial chart is a lesser ending, and letting the 24-sol clock run out fails the expedition.
- **The codex keeps score.** Charted worlds, relics, samples, open relic signals and fitted refits are all listed in one place, next to the discovery log that narrates every find.

## How to play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. Each load deals a fresh sector; `?seed=N` fixes it, `?shot=start|play|rover|end&seed=1` stages the four screenshot scenes, and `?selftest=1` runs the seven built-in headless checks (fly, scan, dock/harvest, rover land/sample, scoop, complete mission, clock expiry) and reports the result in the page title.

## Controls

| Key / mouse | Action |
| --- | --- |
| W / ↑ | Thrust (orbit) / hop (rover) |
| A D / ← → | Steer (orbit) / drive (rover) |
| S / ↓ | Brake (orbit) / collect sample or relic (rover) |
| Click a world | Plot a course (ETA + fuel estimate, slingshot read-out) |
| E | Scan a world in range / dock at Port Gloam in range |
| L | Planetfall — land the rover on a landable world in range |
| Q / Esc | Lift off from the surface (rover) |
| Esc | Undock (when docked at Port Gloam) |
| P | Pause |
| M | Mute / unmute sound |
| Enter / Space | Begin the expedition (title screen) |
| Mouse (depot buttons) | Refuel, buy refits, file the chart, undock |
| Mouse (end screen) | Play again |

## Layout

- `game/index.html` — page, canvas, HUD DOM, loads the modules.
- `game/src/config.js` — constants, palette, world table, contracts, refits.
- `game/src/random.js` — seeded RNG and sector generation.
- `game/src/world.js` — sector state, ship physics, gravity assist, scooping, mission rules.
- `game/src/input.js` — keyboard and mouse, course plotting.
- `game/src/render.js` — canvas drawing: stars, planets, ship, rover terrain, minimap.
- `game/src/scan.js` — scan, dock, refuel, refit, landfall, rover harvest, relic recovery, filing the chart.
- `game/src/sound.js` — WebAudio bleeps generated in code.
- `game/src/main.js` — game loop, HUD, contracts + codex, depot/end overlays, shot states, self-test.
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.
- `serve.ts` — serves `game/` on http://localhost:8080.
- `vendor/makefun-game.ts` — vendored make.fun dossier library (copied unchanged from the kit).
- `shots.json` — the four screenshot scenes (`?shot=start|play|rover|end&seed=1`).
- `screenshots/` — four real renders of this game's own code (1280×800 each).

## Verified locally

- `main.ts` run twice into separate output dirs: **byte-identical outputs** (`diff -r` clean).
- `dossier.json`: 689,433 bytes (cap 1,572,864 bytes) — `buildDossier` wrote it with no refusal.
- Screenshots: 4 JPEGs 1280x800 — 1-start.jpg 109,448 B, 2-play.jpg 125,280 B, 3-rover.jpg 109,677 B, 4-end.jpg 108,422 B.
- `serve.ts`: serves `game/index.html` at `/` (HTTP 200, `text/html`), module files at 200, missing paths at 404, path traversal refused.

## License

MIT — see [LICENSE](LICENSE).
