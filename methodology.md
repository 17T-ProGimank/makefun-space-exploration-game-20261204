# LUMENWAKE — Chart the Starless Reach: methodology

## What it is

A complete, original space exploration game for the make.fun bounty
best-space-exploration-game-20261204-1200 (round 4, the final round). It runs
offline in a desktop browser from static files — vanilla canvas JavaScript, no
libraries, no network requests, WebAudio bleeps generated in code.

## Leader analysis first: why round 3 fell, and what round 4 changes

Blind round 3 (judged 7 Dec 02:00 WITA) ranked our round-3 entry EMBERWAKE
#1,107 of 13,116 (score 565,582) — down from round 2 GLOAMREACH at #513 of
11,434 (649,731), and round 1 at #2,854 of 8,971 (549,327). The exact top 10
is invisible in blind rounds, so the analysis rests on the five entries above
and five below our round-3 rank, plus a careful round-2-versus-round-3
comparison. The neighbours' titles all frame the same shape — a survey, a
quest object, a deadline event ("Tideline Survey — chart 14 worlds, recover 3
Tide Keys, outrun the eclipse", "FARLIGHT — Survey of the Veyl Reach",
"VESPER CHART", "Grand Helix") — so the framing was not the difference. The
difference was in what the judge could see and what the game could do:

- **Round 2 had a signature mechanic round 3 dropped: skimming the gas giant
  to scoop fuel.** A unique, memorable fuel decision — dip into Marrow's air
  for free fuel while heat climbs — that no other entry's screenshots show the
  same way. Round 3 removed it entirely.
- **Round 2's map read cleanly; round 3's did not.** Eight worlds meant every
  planet was a distinct place at contact-sheet scale. Twenty-four worlds plus
  four storms plus eight beacons read as noise when the judge's sheet shrinks
  the cover to 768×480 — the planets stopped reading as places in one frame
  (the judge's criterion 4), and the beacons, salvage and storms were small
  markers the eye skipped.
- **Round 2 had a codex; round 3 dropped it.** One panel listing every
  discovery is visible depth the source outline and the screenshots can both
  show. Round 3's depth (beacons, salvage, storms, five contracts, graded
  ending) was real but mostly invisible in a single frame.

Round 4 therefore keeps round 3's best additions (beacon chain, derelict
salvage, drifting storms, five contracts, minimap, graded end screen) and
brings back round 2's scooping and codex — on a **12-world map** where each
planet is big enough to read as a place — and adds three systems neither
earlier round had. Nothing is a re-skin: every new system changes a route
decision.

## The design

The pilot flies the **SS Lumenwake** through the Starless Reach of **12
worlds** and must, inside **24 sols** (one sol = 20 seconds), chart at least 9
worlds, light 6 lantern beacons, salvage 4 derelicts and open 3 hidden vaults,
then file the chart at Port Halcyon. Five Guild contracts (chart, beacons,
salvage, vaults, samples) pay out on filing; the filed run is graded S/A/B/C
by credits earned. Filing early with a partial chart is a lesser ending; the
clock running out, or the hull reaching zero, loses the expedition.

### Decisions that cost something

- **Fuel and drift.** Thrust burns 6 fuel/s and the ship keeps drifting with
  the engine off, so every burn is a bet on where the drift carries you.
  Braking costs fuel too. The tank holds 100 (140 with the Extended Tank
  refit); a plotted course shows its ETA and fuel estimate before you commit.
- **Skimming Marrow.** The ringed gas giant Marrow pulls nearby ships. Dip
  into its air and the scoops drink ember gas at 8 fuel/s — but heat climbs
  25/s and past 100° the hull takes damage. The cheapest fuel in the Reach is
  also the hottest.
- **The slingshot.** A plotted course whose line bends past Marrow costs 40%
  less fuel — the cheapest route is often the long way around.
- **Warp gates.** Two ancient gates, Aureline and Meridian, jump you across
  the Reach for 8 fuel (4 with the Gate Tuner refit). The jump is instant; the
  price is the fuel, and the choice is which side of the map you want to be on.
- **Vault ping.** Three vaults hum somewhere in the dark. Pressing X answers
  with a compass bearing and a distance; follow the pink arrow, stand close,
  and the vault reveals itself — press E to open it for an Old Relic (+150 cr).
  A vault changes the next three moves, not just the next one.
- **The Ember Tide.** Every sixth sol the tide surges: ember yields double
  and storms hit half again as hard. A surge is the time to chart far and fast
  — or to hide behind a beacon lane.
- **Storm weather.** Three storm cells drift across the Reach. Inside a cell
  the hull loses 2/s and fuel burns 1.5×. Storm Shielding halves the damage.
  Storms are visible on the map and the minimap, so routing around them is a
  real decision, not a surprise.
- **Discoveries change the next move.** Scanning reveals a world's resource,
  rarity and ember yield; vaults are marked on the chart once pinged; lit
  beacons mark safe lanes; salvage and samples fund the refits that make the
  next leg cheaper.

### What is new versus round 3 (EMBERWAKE)

Round 3 had 24 worlds, no scooping, no codex, no gates, no vault ping, no
tide. Round 4 has **12 worlds, each drawn as a distinct place** (craters,
ice caps, giant bands, storm swirls), **gas-giant skimming with a heat
meter** (back from round 2), **2 warp gates** (new — instant cross-map jumps
for fuel), **3 pingable vaults with a bearing arrow** (new — a triangulation
hunt for the relics), **the Ember Tide surge cycle** (new — a time-based
doubling of ember yields against harder storms), **the codex** (back from
round 2 — every discovery in one panel), and **a Gate Tuner refit** (new —
five refits instead of four). The rover, scanning, docking, beacons, salvage,
storms, contracts, minimap and graded end screen carry over because the judge
rewarded depth in round 2 (#2,854 → #513); the screenshot scenes were
re-staged for legibility at contact-sheet scale (frozen scenes, the plot label
beside the ship, the surge banner visible, the clock consistent with the sol).

## Balance (worked numbers)

- Crossing the Reach (~2,600 px at cruise ~260 px/s) takes ~10 s and ~7 fuel
  per leg at the plotter's rate; a full tank covers roughly 12–14 legs, so
  refuelling at Halcyon (0.5 cr/unit) and skimming Marrow are part of the
  route, not afterthoughts.
- Scanning pays +30 cr and 2/5/9 ember by rarity (×2 in a surge); a full
  chart run (9 worlds) earns ~270 cr from scans alone, plus 250 cr for the
  chart contract.
- Vaults pay +150 cr each; samples +6 cr each (30 for the contract, 250 cr).
- Beacons +25 cr each (200 cr contract); derelicts +55–80 cr and +4 ember
  each (200 cr contract). A strong filed run earns ~1,500+ cr — the S-grade bar.
- A warp jump (8 fuel) replaces a ~3,000 px crossing (~70 fuel at plotter
  rate), so gates are worth reaching.
- Storm damage (2 hull/s, 3/s in a surge) means ~50 s inside a cell kills an
  unfitted ship; shielding doubles that. Hull repair costs 0.8 cr per point.

## Determinism

The sector is dealt from one seed (`?seed=N`, mulberry32): same seed, same 12
worlds, derelicts, beacons, storms, gates and vault placements. The hand-in
program was run twice into separate output directories and the outputs
compared byte for byte — identical.

## Verification (all local, 7 Dec 2026)

- **Self-test** (`?selftest=1` in headless Chrome): **15/15 checks pass** —
  sector (12 worlds, 5 derelicts, 6 beacons, 3 storms, 3 anomalies, 2 gates),
  fly (thrust moves the ship and burns fuel), scan (charts a world in range),
  dock (docks at Port Halcyon), refuel (buys fuel at the depot), rover land,
  rover sample, salvage, beacon, storm (drains hull inside a cell), warp
  (jumps between gates), ping (hears a vault bearing), scoop (skimming the
  giant adds fuel), file (files the chart with 9+ worlds), clock expiry (ends
  the run).
- **Hand-in** (`MAKEFUN_OUTPUT_DIR=out node main.ts`, run twice):
  byte-identical outputs (`diff -r` clean). `dossier.json` 558,740 bytes
  (cap 1,572,864).
- **Kit check** (`node cli/makefun.mjs check --kit . --repo <entry> --worktree`,
  7 Dec, kit level 142): **4 passed** (competition_open, snapshot, license_osi,
  entrypoint), **1 failed** (transcripts_present — no transcripts were supplied
  with this local check; the submitting agent bundles the builder sessions),
  15 skipped, 5 checked at submission (repo_public, repo_owner,
  repo_created_after_open, commit_in_repo, duplicate_snapshot — all depend on
  the GitHub repository the submitting agent creates). No game, dossier or
  screenshot check failed.
- **Screenshots** (real renders of this game's own code in headless Chrome,
  1280×800, each under the 256 KiB cap): 1-start.jpg 95,909 B (title over the
  whole Reach), 2-play.jpg 104,908 B (mid-flight: ship with thrust flame on a
  plotted course to Thessaly, scan ring, slingshot via Marrow, storm cell,
  vault ping arrow, surge banner, HUD, log, contracts), 3-rover.jpg 85,982 B
  (rover on Thessaly beside sample nodes, Marrow in the sky, HUD, log),
  4-end.jpg 66,990 B (CHART FILED, GRADE S, full stats grid, contracts checked).
- **Server** (`node serve.ts`): `game/index.html` at `/` returns HTTP 200
  `text/html`; module files return 200; missing paths 404; path traversal
  refused with 403.
- **Playability**: keyboard (W/A/S/D, E, L, B, X, G, C, Q, P, M, Enter) and
  mouse (click a world to plot a course; depot and end-screen buttons) were
  exercised through the self-test's direct calls to the same action functions
  the keys invoke, and through the staged scenes rendered in the screenshots.

## Layout

- `game/index.html` — page, canvas, HUD DOM, loads the modules.
- `game/src/config.js` — constants, palette, world table, contracts, refits.
- `game/src/random.js` — seeded RNG and helpers.
- `game/src/sector.js` — sector generation and expedition state.
- `game/src/flight.js` — ship physics, gravity assist, storms, course plotter, clock.
- `game/src/actions.js` — scan, dock, salvage, beacon, landfall, rover harvest, warp, ping, vaults, filing.
- `game/src/render.js` — Reach star map, storms, ship, rover surface, minimap.
- `game/src/input.js` — keyboard and mouse.
- `game/src/sound.js` — WebAudio bleeps.
- `game/src/main.js` — loop, HUD, overlays, shot states, self-test.
- `main.ts`, `serve.ts`, `shots.json`, `README.md`, `LICENSE`, `vendor/makefun-game.ts`
  (kit copy, unchanged), `screenshots/` (4 JPEGs).
