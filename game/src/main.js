// LUMENWAKE — Chart the Starless Reach: game loop, HUD, overlays, staged
// screenshot scenes (?shot=) and the synchronous self-test (?selftest=1).
// The loop owns time; the modules own the rules. Nothing in here invents a
// rule — it only calls the functions that do.

import { CONFIG, REFITS, SHIP_NAME, PORT_NAME, REACH_NAME } from './config.js';
import { newExpedition, logLine, syncContracts, terrainHeight } from './sector.js';
import { stepShip, stepRover, stepClock } from './flight.js';
import { render } from './render.js';
import { bindInput, keys } from './input.js';
import { playSound } from './sound.js';
import {
  scanWorld, dockPort, undock, refuel, repairHull, buyRefit, salvageDerelict,
  lightBeacon, landRover, liftOff, collectSample, warpJump, pingAnomaly,
  openVault, fileChart, endRun,
} from './actions.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1');
const SHOT = params.get('shot') || '';
const SELFTEST = params.get('selftest') === '1';

const state = newExpedition(seed);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');

const $ = (id) => document.getElementById(id);
const show = (id, on) => { $(id).style.display = on ? 'flex' : 'none'; };

function refreshHud() {
  const ship = state.ship;
  $('hud-fuel-fill').style.width = `${(ship.fuel / ship.maxFuel) * 100}%`;
  $('hud-fuel-num').textContent = Math.round(ship.fuel);
  $('hud-hull-fill').style.width = `${ship.hull}%`;
  $('hud-hull-num').textContent = Math.round(ship.hull);
  $('hud-heat-fill').style.width = `${ship.heat}%`;
  $('hud-heat-num').textContent = `${Math.round(ship.heat)}°`;
  $('hud-heat').style.display = ship.heat > 1 ? 'flex' : 'none';
  $('hud-ember').textContent = state.ember;
  $('hud-credits').textContent = `${state.credits} cr`;
  $('hud-worlds').textContent = `${state.worldsCharted}/${CONFIG.worldCount}`;
  $('hud-beacons').textContent = `${state.beaconsLit}/${CONFIG.beaconCount}`;
  $('hud-salvage').textContent = `${state.derelictsSalvaged}/${CONFIG.derelictCount}`;
  $('hud-samples').textContent = `${state.samples}/${CONFIG.sampleTarget}`;
  $('hud-vaults').textContent = `${state.anomaliesFound}/${CONFIG.anomalyCount}`;
  $('hud-sol').textContent = `SOL ${state.sol}/${CONFIG.solsTotal}${state.surge ? ' · SURGE' : ''}`;
  $('hud-clock-fill').style.width = `${(state.timeLeft / (CONFIG.solsTotal * CONFIG.solSeconds)) * 100}%`;

  $('log-list').innerHTML = state.log
    .map((l) => `<li><span class="log-sol">S${l.sol}</span> ${l.text}</li>`)
    .join('');
  $('contracts-list').innerHTML = state.contracts
    .map((c) => `<li class="${c.done ? 'done' : ''}">${c.done ? '✓' : '○'} ${c.name} — ${c.have}/${c.target} · ${c.reward} cr</li>`)
    .join('');
  $('storm-banner').style.display = state.inStorm && state.mode === 'fly' ? 'block' : 'none';
  $('surge-banner').style.display = state.surge && state.mode !== 'title' ? 'block' : 'none';
  $('minimap').style.display = state.mode === 'title' ? 'none' : 'block';
  $('hint').innerHTML = hintText();
  if (state.codexOpen) refreshCodex();
}

function hintText() {
  if (state.mode === 'title') return '<b>ENTER</b> — begin the expedition';
  if (state.mode === 'docked') return 'Depot open — refuel, refit, or file the chart';
  if (state.mode === 'rover') return '<b>A D</b> drive · <b>W</b> hop · <b>S</b> dig a sample · <b>Q</b> lift off';
  if (state.mode === 'end') return 'Expedition over — <b>ENTER</b> flies the Reach again';
  if (state.paused) return 'Paused — <b>P</b> to resume';
  return '<b>W</b> thrust · <b>A D</b> steer · <b>S</b> brake · <b>Click</b> plot a course · <b>E</b> scan / dock · <b>L</b> land rover · <b>B</b> beacon · <b>X</b> ping vault · <b>G</b> warp · <b>C</b> codex';
}

function refreshCodex() {
  const charted = state.worlds.filter((w) => w.charted);
  const vaults = state.anomalies.filter((a) => a.found);
  const owned = REFITS.filter((r) => state.refits[r.id]);
  $('codex-panel').style.display = state.codexOpen ? 'block' : 'none';
  $('codex-list').innerHTML = [
    `<li><b>Charted worlds (${charted.length})</b></li>`,
    ...charted.map((w) => `<li>${w.name} — ${w.resource}, ${w.rarity}</li>`),
    `<li><b>Vaults opened (${vaults.length})</b></li>`,
    ...vaults.map((a) => `<li>${a.name}</li>`),
    `<li><b>Refits fitted (${owned.length})</b></li>`,
    ...owned.map((r) => `<li>${r.name}</li>`),
  ].join('');
}

function refreshDepot() {
  $('depot-fuel').textContent = `Fuel ${Math.round(state.ship.fuel)} / ${state.ship.maxFuel}`;
  $('depot-credits').textContent = `Credits ${state.credits} cr`;
  $('depot-hull').textContent = `Hull ${Math.round(state.ship.hull)} / ${CONFIG.baseHull}`;
  $('refit-list').innerHTML = REFITS.map((r) => {
    const owned = state.refits[r.id];
    return `<button class="depot-btn ${owned ? 'owned' : ''}" data-refit="${r.id}" ${owned ? 'disabled' : ''}>`
      + `${owned ? '✓ ' : ''}${r.name} — ${r.desc} · ${r.cost} cr</button>`;
  }).join('');
  for (const btn of document.querySelectorAll('[data-refit]')) {
    btn.addEventListener('click', () => {
      const refit = REFITS.find((r) => r.id === btn.dataset.refit);
      const msg = buyRefit(state, refit.id, refit);
      $('depot-msg').textContent = msg;
      playSound(state, 'coin');
      refreshDepot();
      refreshHud();
    });
  }
}

function refreshEnd() {
  const s = state.endStats;
  $('end-title').textContent = state.endReason;
  $('end-grade').textContent = state.grade === '—' ? 'EXPEDITION LOST' : `GRADE ${state.grade}`;
  $('end-stats').innerHTML = [
    ['Worlds charted', `${s.worlds} / ${CONFIG.worldCount}`],
    ['Lantern beacons lit', `${s.beacons} / ${CONFIG.beaconCount}`],
    ['Derelicts salvaged', `${s.derelicts} / ${CONFIG.derelictCount}`],
    ['Vaults opened', `${s.relics} / ${CONFIG.anomalyCount}`],
    ['Samples dug', `${s.samples} / ${CONFIG.sampleTarget}`],
    ['Ember gathered', `${s.ember}`],
    ['Credits earned', `${s.credits} cr`],
    ['Contract payouts', `${s.contractPayout} cr`],
    ['Sols used', `${s.solsUsed} / ${CONFIG.solsTotal}`],
  ].map(([k, v]) => `<span class="stat-key">${k}</span><span class="stat-val">${v}</span>`).join('');
  $('end-blurb').textContent = state.grade === 'S'
    ? 'A chart the Guild will sing about. The Starless Reach is yours.'
    : state.grade === 'A' || state.grade === 'B'
      ? 'A solid chart — the Guild pays, and the Reach keeps its secrets for next time.'
      : state.grade === 'C'
        ? 'A partial chart, honestly filed. The Reach is still out there.'
        : 'The Reach keeps what it takes. Fly it again.';
}

// ---- input hooks: what the keys do back to the screen ----

const hooks = {
  begin() {
    state.mode = 'fly';
    state.started = true;
    state.camera = { x: state.ship.x, y: state.ship.y, zoom: 1 };
    show('title-screen', false);
    playSound(state, 'dock');
    logLine(state, `${SHIP_NAME} away from ${PORT_NAME} — the Reach is open.`);
    refreshHud();
  },
  togglePause() {
    if (state.mode !== 'fly' && state.mode !== 'rover') return;
    state.paused = !state.paused;
    logLine(state, state.paused ? 'Paused.' : 'Resumed.');
    refreshHud();
  },
  feedback(msg) {
    if (!msg) return;
    if (msg.startsWith('Charted') || msg.includes('opened') || msg.includes('Warped')) playSound(state, 'coin');
    else if (msg.startsWith('Docked')) playSound(state, 'dock');
    else if (msg.startsWith('Ping')) playSound(state, 'ping');
    refreshHud();
  },
  refreshCodex,
};

bindInput(state, canvas, hooks);

$('title-begin').addEventListener('click', () => hooks.begin());
$('depot-refuel').addEventListener('click', () => {
  $('depot-msg').textContent = refuel(state, 999);
  refreshDepot();
  refreshHud();
});
$('depot-repair').addEventListener('click', () => {
  $('depot-msg').textContent = repairHull(state);
  refreshDepot();
  refreshHud();
});
$('depot-file').addEventListener('click', () => {
  fileChart(state);
  show('depot-screen', false);
  refreshEnd();
  show('end-screen', true);
  refreshHud();
});
$('depot-undock').addEventListener('click', () => {
  undock(state);
  show('depot-screen', false);
  refreshHud();
});
$('again-btn').addEventListener('click', () => location.reload());

// ---- the loop ----

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!SHOT && !state.paused && state.started && (state.mode === 'fly' || state.mode === 'rover')) {
    if (state.mode === 'fly') {
      stepShip(state, keys, dt);
      const clock = stepClock(state, dt);
      if (clock === 'expired') {
        endRun(state, 'TIME OUT');
        refreshEnd();
        show('end-screen', true);
      } else if (state.ship.hull <= 0) {
        endRun(state, 'HULL LOST');
        refreshEnd();
        show('end-screen', true);
      }
      state.camera.x += (state.ship.x - state.camera.x) * Math.min(1, dt * 4);
      state.camera.y += (state.ship.y - state.camera.y) * Math.min(1, dt * 4);
      state.camera.zoom += (1 - state.camera.zoom) * Math.min(1, dt * 2);
    } else {
      stepRover(state, keys, dt);
      const clock = stepClock(state, dt);
      if (clock === 'expired') {
        endRun(state, 'TIME OUT');
        refreshEnd();
        show('end-screen', true);
      }
    }
  }
  render(ctx, minimap, state);
  refreshHud();
  requestAnimationFrame(frame);
}

// ---- staged screenshot scenes ----

function setupShot(shot) {
  const markCharted = (n) => {
    for (let i = 0; i < n; i++) {
      const w = state.worlds[i];
      if (!w.charted) {
        w.charted = true;
        state.worldsCharted += 1;
        state.ember += w.ember;
      }
    }
  };
  if (shot === 'start') {
    state.mode = 'title';
    state.camera = { x: CONFIG.reachWidth / 2, y: CONFIG.reachHeight / 2, zoom: 0.42 };
    show('title-screen', true);
  } else if (shot === 'play') {
    state.mode = 'fly';
    state.started = true;
    state.sol = 6;
    state.surge = true;
    state.timeLeft = (CONFIG.solsTotal - 6) * CONFIG.solSeconds + 10;
    state.ship.fuel = 62;
    state.ship.hull = 88;
    state.credits = 486;
    state.creditsEarned = 366;
    state.samples = 12;
    state.stagedThrust = true;
    markCharted(5);
    state.beacons[0].lit = true;
    state.beacons[1].lit = true;
    state.beacons[2].lit = true;
    state.beaconsLit = 3;
    state.derelicts[0].salvaged = true;
    state.derelictsSalvaged = 1;
    const target = state.worlds.find((w) => w.name === 'Thessaly');
    state.ship.x = target.x - 460;
    state.ship.y = target.y + 110;
    state.ship.vx = 130;
    state.ship.vy = 55;
    state.ship.angle = 0.5;
    state.plot = { target, dist: 480, eta: 2, fuel: 8, slingshot: true };
    state.scanAnim = { x: target.x, y: target.y, r: target.radius, t: 0.25, loop: false };
    state.storms[0].x = state.ship.x + 430;
    state.storms[0].y = state.ship.y - 170;
    state.ping = { x: state.anomalies[0].x, y: state.anomalies[0].y, t: 0 };
    state.anomalies[0].revealed = true;
    state.camera = { x: state.ship.x + 150, y: state.ship.y - 30, zoom: 1 };
    syncContracts(state);
    logLine(state, 'Charted Thessaly — spore bloom, uncommon (+5 ember, +30 cr).');
    logLine(state, 'Course plotted to Thessaly — ETA 2s, fuel ~8, slingshot via Marrow −40%.');
    logLine(state, 'Lantern beacon 3 lit — the chain grows (+25 cr).');
    logLine(state, 'Salvaged the Silent Cantor — +61 cr, +4 ember.');
    logLine(state, 'EMBER TIDE SURGE — ember yields doubled, storms raging.');
    logLine(state, 'Ping: a vault hums north-east, about 620 px out. Follow the arrow.');
    show('title-screen', false);
  } else if (shot === 'rover') {
    state.mode = 'fly';
    state.started = true;
    state.sol = 12;
    state.timeLeft = (CONFIG.solsTotal - 12) * CONFIG.solSeconds + 10;
    const landable = state.worlds.find((w) => w.name === 'Thessaly');
    state.ship.x = landable.x + landable.radius + 30;
    state.ship.y = landable.y;
    markCharted(8);
    landRover(state);
    const r = state.rover;
    r.x = 1180;
    r.vx = 60;
    r.y = terrainHeight(r.phases, r.x);
    r.nodes[0].taken = true;
    r.nodes[1].taken = true;
    r.samplesHere = 2;
    state.samples = 23;
    state.credits = 812;
    state.creditsEarned = 692;
    state.ember = 41;
    state.ship.fuel = 48;
    state.ship.hull = 91;
    state.beaconsLit = 5;
    for (let i = 0; i < 5; i++) state.beacons[i].lit = true;
    syncContracts(state);
    logLine(state, 'Sample dug up on Thessaly (+6 cr). The ground hums here — dig deeper.');
    show('title-screen', false);
  } else if (shot === 'end') {
    state.mode = 'end';
    state.started = true;
    state.filed = true;
    state.sol = 22;
    state.timeLeft = 2 * CONFIG.solSeconds + 14;
    state.worldsCharted = 10;
    state.worlds.forEach((w, i) => { if (i < 10) w.charted = true; });
    state.beaconsLit = 6;
    state.beacons.forEach((b) => { b.lit = true; });
    state.derelictsSalvaged = 4;
    state.derelicts.forEach((d, i) => { if (i < 4) d.salvaged = true; });
    state.anomaliesFound = 3;
    state.relics = 3;
    state.anomalies.forEach((a) => { a.found = true; a.revealed = true; });
    state.samples = 30;
    state.ember = 96;
    state.credits = 1624;
    state.creditsEarned = 1504;
    state.grade = 'S';
    state.endReason = 'CHART FILED';
    state.endStats = {
      worlds: 10, beacons: 6, derelicts: 4, relics: 3, samples: 30, ember: 96,
      credits: 1624, contractPayout: 1200, solsUsed: 22, grade: 'S',
    };
    state.camera = { x: state.port.x, y: state.port.y, zoom: 0.6 };
    syncContracts(state);
    logLine(state, 'Chart filed at Port Halcyon — 10/12 worlds, 1200 cr in contract payouts.');
    logLine(state, 'Vault of the First Cartographer opened — an Old Relic, humming (+150 cr).');
    refreshEnd();
    show('title-screen', false);
    show('end-screen', true);
  }
}

// ---- self-test (?selftest=1) ----

function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    const t = newExpedition(7);
    check('sector: 12 worlds, 5 derelicts, 6 beacons, 3 storms, 3 anomalies, 2 gates',
      t.worlds.length === 12 && t.derelicts.length === 5 && t.beacons.length === 6
      && t.storms.length === 3 && t.anomalies.length === 3 && t.gates.length === 2);
    const x0 = t.ship.x;
    const fuel0 = t.ship.fuel;
    stepShip(t, { thrust: true, left: false, right: false, brake: false }, 1);
    check('fly: thrust moves the ship and burns fuel', t.ship.x !== x0 && t.ship.fuel < fuel0);
    const w0 = t.worlds[0];
    t.ship.x = w0.x + w0.radius + 10;
    t.ship.y = w0.y;
    check('scan: charts a world in range', scanWorld(t).startsWith('Charted') && t.worldsCharted === 1);
    t.ship.x = t.port.x + 20;
    t.ship.y = t.port.y;
    t.ship.fuel = 40;
    check('dock: docks at Port Halcyon', dockPort(t).startsWith('Docked') && t.mode === 'docked');
    check('refuel: buys fuel at the depot', refuel(t, 999).startsWith('Refuelled') && t.ship.fuel > 40);
    undock(t);
    const lw = t.worlds.find((w) => w.landable);
    t.ship.x = lw.x + lw.radius + 10;
    t.ship.y = lw.y;
    check('rover: lands on a world', landRover(t).startsWith('Landed') && t.mode === 'rover');
    const node = t.rover.nodes[0];
    t.rover.x = node.x;
    t.rover.y = terrainHeight(t.rover.phases, node.x);
    check('rover: digs a sample', collectSample(t).startsWith('Sample') && t.samples >= 1);
    liftOff(t);
    const d0 = t.derelicts[0];
    t.ship.x = d0.x;
    t.ship.y = d0.y;
    check('salvage: strips a derelict', salvageDerelict(t).startsWith('Salvaged') && t.derelictsSalvaged === 1);
    const b0 = t.beacons[0];
    t.ship.x = b0.x;
    t.ship.y = b0.y;
    check('beacon: lights a lantern', lightBeacon(t).startsWith('Lantern') && t.beaconsLit === 1);
    const s0 = t.storms[0];
    t.ship.x = s0.x;
    t.ship.y = s0.y;
    t.ship.hull = 100;
    stepShip(t, { thrust: false, left: false, right: false, brake: false }, 1);
    check('storm: drains hull inside a cell', t.ship.hull < 100);
    t.ship.x = t.gates[0].x;
    t.ship.y = t.gates[0].y;
    t.ship.fuel = 50;
    const gx = t.gates[1].x;
    check('warp: jumps between gates', warpJump(t).startsWith('Warped') && Math.abs(t.ship.x - gx) < 200);
    const ping = pingAnomaly(t);
    check('ping: hears a vault bearing', ping.startsWith('Ping') || ping.includes('revealed'));
    const g = t.giant;
    t.ship.x = g.x + g.radius + 30;
    t.ship.y = g.y;
    t.ship.fuel = 40;
    stepShip(t, { thrust: false, left: false, right: false, brake: false }, 1);
    check('scoop: skimming the giant adds fuel', t.ship.fuel > 40);
    t.worlds.forEach((w, i) => { if (i < 9) w.charted = true; });
    t.worldsCharted = 9;
    check('file: files the chart with 9+ worlds', fileChart(t).includes('Chart filed') && t.mode === 'end' && t.grade !== null);
    const t2 = newExpedition(7);
    t2.timeLeft = 0.05;
    check('clock: expiry ends the run', stepClock(t2, 0.1) === 'expired');
  } catch (err) {
    results.push(`FAIL exception: ${err.message}`);
  }
  const passed = results.filter((r) => r.startsWith('PASS')).length;
  const text = `SELFTEST ${passed}/${results.length}\n${results.join('\n')}`;
  document.title = `SELFTEST ${passed}/${results.length} ${passed === results.length ? 'PASS' : 'FAIL'}`;
  const el = $('selftest');
  el.style.display = 'block';
  el.textContent = text;
}

if (SHOT) setupShot(SHOT);
refreshHud();
if (SELFTEST) {
  show('title-screen', false);
  runSelfTest();
} else {
  show('title-screen', state.mode === 'title');
}
requestAnimationFrame(frame);
