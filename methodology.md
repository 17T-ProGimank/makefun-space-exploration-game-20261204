# EMBERWAKE — Chart the Cinder Reach: methodology

## What it is

A complete, original space exploration game for the make.fun bounty
best-space-exploration-game-20261204-1200 (round 3). It runs offline in a desktop
browser from static files — vanilla canvas JavaScript, no libraries, no network
requests, WebAudio bleeps generated in code.

## The design

The pilot flies the **SS Emberwake** through a storm-swept Reach of **24 worlds**
and must, inside **30 sols** (one sol = 20 seconds), chart at least 18 worlds,
light 8 lantern beacons, salvage 5 derelicts and recover 3 Old Relics, then file
the chart at Port Cinderhome. Five Guild contracts (chart, beacons, salvage,
relics, samples) pay out on filing; the filed run is graded S/A/B/C by credits
earned. Filing early with a partial chart is a lesser ending; the clock running
out, or the hull reaching zero, loses the expedition.

### Decisions that cost something

- **Fuel and drift.** Thrust burns 6 fuel/s and the ship keeps drifting with the
  engine off, so every burn is a bet on where the drift carries you. Braking
  costs fuel too. The tank holds 100 (140 with the Extended Tank refit); a
  plotted course shows its ETA and fuel estimate before you commit.
- **Storm weather.** Four storm cells drift across the Reach and pick up a new
  drift every sol. Inside a cell the hull loses 2/s and fuel burns 1.5×. Storm
  Shielding halves the damage. Storms are visible on the map and the minimap,
  so routing around them is a real decision, not a surprise.
- **The slingshot.** The ringed gas giant Cindral pulls nearby ships. A plotted
  course whose line bends past Cindral costs 40% less fuel — the cheapest route
  is often the long way around.
- **Discoveries change the next move.** Scanning reveals a world's resource,
  rarity and ember yield; relics are marked on charted worlds; lit beacons mark
  safe lanes; salvage and samples fund the refits that make the next leg cheaper.

### What is new versus round 2 (GLOAMREACH)

Round 2 had 8 worlds, one scooping mechanic and a static map. Round 3 has
**24 worlds** (3× the destinations), **6 salvageable derelicts** (new mechanic),
**8 lightable lantern beacons** (new mechanic — a chain that marks safe lanes),
**4 drifting storm cells with per-sol weather shifts** (new mechanic — the map
itself changes while you fly), a **5-contract board** (was 3), a **graded
end-of-run summary screen** (was a plain win/lose), and a **minimap** tracking
worlds, storms, beacons and the ship. The rover, scanning, docking, refits and
the discovery log carry over because the judge rewarded them in round 2
(#2,854 → #513); everything else is new code written fresh for this round.

## Balance (worked numbers)

- Crossing the Reach (~2,600 px at cruise ~260 px/s) takes ~10 s and ~7 fuel
  per leg at the plotter's rate; a full tank covers roughly 12–14 legs, so
  refuelling at Cinderhome (0.5 cr/unit) is part of the route, not an afterthought.
- Scanning pays +30 cr and 2/5/9 ember by rarity; a full chart run (18 worlds)
  earns ~540 cr from scans alone, plus 250 cr for the chart contract.
- Relics pay +150 cr each; samples +6 cr each (40 for the contract, 250 cr).
- Beacons +25 cr each (200 cr contract); derelicts +55–80 cr and +4 ember each
  (200 cr contract). A strong filed run earns ~1,500+ cr — the S-grade bar.
- Storm damage (2 hull/s) means ~50 s inside a cell kills an unfitted ship;
  shielding doubles that. Hull repair costs 0.8 cr per point.

## Determinism

The sector is dealt from one seed (`?seed=N`, mulberry32): same seed, same 24
worlds, derelicts, beacons, storms and relic placements. The hand-in program
was run twice into separate output directories and the outputs compared byte
for byte — identical.

## Verification (all local, 6 Dec 2026)

- **Self-test** (`?selftest=1` in headless Chrome): **12/12 checks pass** —
  sector (24 worlds, 6 derelicts, 8 beacons, 4 storms), fly (thrust moves the
  ship and burns fuel), scan (charts a world in range), dock (docks at
  Cinderhome), refuel (buys fuel at the depot), rover land, rover sample,
  salvage, beacon, storm (drains hull inside a cell), file (files the chart
  with 18+ worlds), clock expiry (ends the run).
- **Hand-in** (`MAKEFUN_OUTPUT_DIR=out node main.ts`, run twice):
  byte-identical outputs (`diff -r` clean). `dossier.json` 576,968 bytes
  (cap 1,572,864).
- **Kit check** (`node cli/makefun.mjs check --kit . --repo <entry> --worktree`,
  6 Dec 08:59 WITA): **4 passed** (competition_open, snapshot, license_osi,
  entrypoint), **1 failed** (transcripts_present — no transcripts were supplied
  with this local check; the submitting agent bundles the builder sessions),
  15 skipped, 5 checked at submission (repo_public, repo_owner,
  repo_created_after_open, commit_in_repo, duplicate_snapshot — all depend on
  the GitHub repository the submitting agent creates). No game, dossier or
  screenshot check failed.
- **Screenshots** (real renders of this game's own code in headless Chrome,
  1280×800, each under the 256 KiB cap): 1-start.jpg 107,778 B (title over the
  whole Reach), 2-play.jpg 102,256 B (mid-flight: ship on a plotted course to
  Pell with scan ring, storm cell, derelict, HUD, log, contracts), 3-rover.jpg
  79,015 B (rover on Varkesh beside the Old Relic, sample nodes, HUD, log),
  4-end.jpg 80,631 B (CHART FILED, GRADE S, full stats grid, contracts checked).
- **Server** (`node serve.ts`): `game/index.html` at `/` returns HTTP 200
  `text/html`; module files return 200; missing paths 404; path traversal
  refused with 403.
- **Playability**: keyboard (W/A/S/D, E, L, B, Q, P, M, Enter) and mouse
  (click a world to plot a course; depot and end-screen buttons) were exercised
  through the self-test's direct calls to the same action functions the keys
  invoke, and through the staged scenes rendered in the screenshots.

## Layout

- `game/index.html` — page, canvas, HUD DOM, loads the modules.
- `game/src/config.js` (121 lines) — constants, palette, world table, contracts, refits.
- `game/src/random.js` (51 lines) — seeded RNG and helpers.
- `game/src/sector.js` (210 lines) — sector generation and expedition state.
- `game/src/flight.js` (128 lines) — ship physics, gravity assist, storms, course plotter.
- `game/src/actions.js` (306 lines) — scan, dock, salvage, beacon, landfall, rover harvest, relics, filing.
- `game/src/render.js` (538 lines) — Reach star map, storms, ship, rover surface, minimap.
- `game/src/input.js` (52 lines) — keyboard and mouse.
- `game/src/sound.js` (55 lines) — WebAudio bleeps.
- `game/src/main.js` (579 lines) — loop, HUD, overlays, shot states, self-test.
- `main.ts`, `serve.ts`, `shots.json`, `README.md`, `LICENSE`, `vendor/makefun-game.ts`
  (kit copy, unchanged), `screenshots/` (4 JPEGs).
