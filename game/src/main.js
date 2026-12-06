// EMBERWAKE — Chart the Cinder Reach: game loop, HUD, depot and end overlays,
// staged screenshot scenes (?shot=) and the synchronous self-test (?selftest=1).

import { CONFIG, PALETTE, REFITS, CONTRACTS } from './config.js';
import { clamp, distance } from './random.js';
import { newExpedition, findWorld, logLine, contractById } from './sector.js';import { stepShip, stepStorms, plotCourse, clearPlotIfArrived, scanRangeOf } from './flight.js';
import {
  scanWorld, dockPort, undock, refuel, repairHull, buyRefit, salvageDerelict,
  lightBeacon, landRover, stepRover, collectSample, liftOff, fileChart, expireClock, nearPort,
  terrainHeight,
} from './actions.js';
import { drawSpace, drawRover, drawMinimap } from './render.js';
import { createInput } from './input.js';
import * as sound from './sound.js';

const params = new URLSearchParams(location.search);
const SEED = Math.abs(parseInt(params.get('seed') || '1', 10)) || 1;
const SHOT = params.get('shot') || '';
const SELFTEST = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const miniCtx = minimap.getContext('2d');

const state = newExpedition(SEED);
const input = createInput(canvas, onCanvasClick);

function $(id) { return document.getElementById(id); }

// ---- overlays ----

function show(id, visible) {
  const el = $(id);
  if (el) el.style.display = visible ? 'flex' : 'none';
}

function refreshDepot() {
  $('depot-fuel').textContent = `Fuel ${Math.round(state.ship.fuel)}/${state.ship.maxFuel} — refuel full: ${Math.ceil((state.ship.maxFuel - state.ship.fuel) * CONFIG.refuelCostPerUnit)} cr`;
  $('depot-hull').textContent = `Hull ${Math.round(state.ship.hull)}/100 — repair: ${Math.ceil((100 - state.ship.hull) * CONFIG.repairCostPerHull)} cr`;
  $('depot-credits').textContent = `Credits ${state.credits} cr`;
  const list = $('refit-list');
  list.innerHTML = '';
  for (const r of REFITS) {
    const owned = state.refits[r.id];
    const btn = document.createElement('button');
    btn.className = 'depot-btn' + (owned ? ' owned' : '');
    btn.textContent = owned ? `${r.name} — FITTED` : `${r.name} — ${r.cost} cr · ${r.desc}`;
    btn.disabled = owned || state.credits < r.cost;
    btn.addEventListener('click', () => {
      const msg = buyRefit(state, r.id);
      $('depot-msg').textContent = msg;
      sound.soundDock();
      refreshDepot();
    });
    list.appendChild(btn);
  }
}

function refreshEnd() {
  const s = state.endStats;
  if (!s) return;
  $('end-title').textContent = state.endReason;
  $('end-grade').textContent = state.filed ? `GRADE ${state.grade}` : 'NO GRADE';
  $('end-grade').style.color = state.filed ? PALETTE.hudGold : PALETTE.hudRed;
  const rows = [
    ['Worlds charted', `${s.worlds} / 24`],
    ['Lantern beacons lit', `${s.beacons} / 8`],
    ['Derelicts salvaged', `${s.derelicts} / 6`],
    ['Relics recovered', `${s.relics} / 3`],
    ['Samples dug up', `${s.samples} / 40`],
    ['Ember gathered', `${s.ember}`],
    ['Contract payout', `${s.contractPayout} cr`],
    ['Final credits', `${s.credits} cr`],
    ['Sols used', `${s.solsUsed} / 30`],
  ];
  const grid = $('end-stats');
  grid.innerHTML = '';
  for (const [k, v] of rows) {
    const kd = document.createElement('div');
    kd.className = 'stat-key';
    kd.textContent = k;
    const vd = document.createElement('div');
    vd.className = 'stat-val';
    vd.textContent = v;
    grid.appendChild(kd);
    grid.appendChild(vd);
  }
  $('end-blurb').textContent = state.filed
    ? 'The Guild stamps your chart and pays the contracts. The Cinder Reach is mapped — this run.'
    : state.endReason.startsWith('SHIP')
      ? 'The Emberwake broke apart in the dark. The Reach keeps what it takes.'
      : 'Sol 30 ended with the chart unfiled. The Reach keeps its secrets.';
}

// ---- HUD ----

function refreshHud() {
  $('hud-fuel-fill').style.width = `${(state.ship.fuel / state.ship.maxFuel) * 100}%`;
  $('hud-fuel-num').textContent = `${Math.round(state.ship.fuel)}`;
  $('hud-hull-fill').style.width = `${state.ship.hull}%`;
  $('hud-hull-num').textContent = `${Math.round(state.ship.hull)}`;
  $('hud-hull-fill').style.background = state.ship.hull < 30 ? PALETTE.hudRed : PALETTE.hudGreen;
  $('hud-ember').textContent = `${state.ember}`;
  $('hud-credits').textContent = `${state.credits} cr`;
  $('hud-sol').textContent = `SOL ${state.sol}/30`;
  $('hud-clock-fill').style.width = `${(state.timeLeft / (CONFIG.solsTotal * CONFIG.solSeconds)) * 100}%`;
  $('hud-worlds').textContent = `${state.worldsCharted}/24`;
  $('hud-beacons').textContent = `${state.beaconsLit}/8`;
  $('hud-salvage').textContent = `${state.derelictsSalvaged}/6`;
  $('hud-samples').textContent = `${state.samples}/40`;
  $('hud-relics').textContent = `${state.relics}/3`;
  $('storm-banner').style.display = state.inStorm && state.mode === 'fly' ? 'block' : 'none';
  $('hint').textContent = hintText();
  const logEl = $('log-list');
  logEl.innerHTML = '';
  for (const entry of state.log.slice(0, 9)) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="log-sol">SOL ${entry.sol}</span> ${entry.text}`;
    logEl.appendChild(li);
  }
  const conEl = $('contracts-list');
  conEl.innerHTML = '';
  for (const c of state.contracts) {
    const li = document.createElement('li');
    li.className = c.done ? 'done' : '';
    li.textContent = `${c.done ? '✓ ' : ''}${c.name}: ${Math.min(c.have, c.target)}/${c.target} · ${c.reward} cr`;
    conEl.appendChild(li);
  }
}

function hintText() {
  if (state.mode === 'title') return 'ENTER — begin the expedition';
  if (state.mode === 'docked') return 'Depot open — refuel, repair, refit, or file the chart';
  if (state.mode === 'rover') return 'A/D drive · W hop · S dig sample or relic · Q lift off';
  if (state.mode === 'end') return 'ENTER — fly the Reach again';
  if (state.paused) return 'PAUSED — P to resume';
  const parts = ['W thrust · A/D steer · S brake', 'E scan / dock / salvage', 'L land rover', 'B light beacon'];
  if (nearPort(state)) parts.push('— E docks at Cinderhome');
  return parts.join(' · ');
}

// ---- starting, ending ----

function beginExpedition() {
  state.mode = 'fly';
  state.started = true;
  state.camera.zoom = 1;
  show('title-screen', false);
  logLine(state, `Expedition begun. Chart ${CONFIG.chartTarget} of 24 worlds and file at Cinderhome before Sol 30.`);
  logLine(state, 'Storm cells drift with the wind — watch the map, and mind Cindral\'s pull.');
  sound.soundDock();
}

function endRunHullLost() {
  expireClock(state);
  state.endReason = 'SHIP LOST — HULL BREACHED';
  state.endStats.solsUsed = state.sol;
  refreshEnd();
  show('end-screen', true);
}

// ---- input actions ----

function onCanvasClick(screenX, screenY) {
  if (state.mode === 'title') { beginExpedition(); return; }
  if (state.mode !== 'fly') return;
  const cam = state.camera;
  const wx = (screenX - CONFIG.canvasWidth / 2) / cam.zoom + cam.x;
  const wy = (screenY - CONFIG.canvasHeight / 2) / cam.zoom + cam.y;
  let best = null;
  let bestD = Infinity;
  for (const w of state.worlds) {
    const d = distance(wx, wy, w.x, w.y);
    if (d < w.radius + 40 && d < bestD) {
      bestD = d;
      best = w;
    }
  }
  if (best) {
    state.plot = plotCourse(state, best);
    logLine(state, `Course plotted to ${best.name} — ETA ${state.plot.eta}s, fuel ~${state.plot.fuel}${state.plot.slingshot ? ', slingshot via Cindral −40%' : ''}.`);
    sound.beep(660, 0.08, 'sine', 0.06);
  }
}

function handleActionKeys() {
  if (input.consume('KeyP')) {
    if (state.mode === 'fly' || state.mode === 'rover') {
      state.paused = !state.paused;
    }
  }
  if (input.consume('KeyM')) {
    sound.setMuted(!sound.isMuted());
    logLine(state, sound.isMuted() ? 'Sound muted.' : 'Sound on.');
  }
  if (state.mode === 'title' && (input.consume('Enter') || input.consume('Space'))) {
    beginExpedition();
    return;
  }
  if (state.mode === 'end' && (input.consume('Enter') || input.consume('Space'))) {
    location.search = `?seed=${SEED}`;
    return;
  }
  if (state.paused) return;
  if (state.mode === 'fly') {
    if (input.consume('KeyE')) {
      if (nearPort(state)) {
        const msg = dockPort(state);
        $('depot-msg').textContent = msg;
        refreshDepot();
        show('depot-screen', true);
        sound.soundDock();
      } else {
        const salvaged = salvageDerelict(state);
        if (salvaged.startsWith('Salvaged')) {
          sound.soundSalvage();
        } else {
          const scanned = scanWorld(state);
          if (scanned.startsWith('Charted')) sound.soundScan();
          else { $('hint').textContent = salvaged === 'No derelict in salvage range.' ? scanned : salvaged; sound.soundError(); }
        }
      }
    }
    if (input.consume('KeyL')) {
      const msg = landRover(state);
      if (msg.startsWith('Landed')) sound.soundDock();
      else sound.soundError();
    }
    if (input.consume('KeyB')) {
      const msg = lightBeacon(state);
      if (msg.startsWith('Beacon')) sound.soundBeacon();
      else sound.soundError();
    }
  }
  if (state.mode === 'rover') {
    if (input.consume('KeyS')) {
      const msg = collectSample(state);
      if (msg.includes('RELIC')) sound.soundRelic();
      else if (msg.startsWith('Sample')) sound.soundSalvage();
      else sound.soundError();
    }
    if (input.consume('KeyQ') || input.consume('Escape')) liftOff(state);
  }
  if (state.mode === 'docked' && input.consume('Escape')) {
    show('depot-screen', false);
    undock(state);
  }
}

// ---- clock ----

function stepClock(dt) {
  state.timeLeft -= dt;
  state.solClock += dt;
  if (state.solClock >= CONFIG.solSeconds) {
    state.solClock -= CONFIG.solSeconds;
    if (state.sol < CONFIG.solsTotal) {
      state.sol += 1;
      // The Reach weather shifts every sol: storms pick up a new drift.
      for (const s of state.storms) {
        s.vx += (Math.random() - 0.5) * 6;
        s.vy += (Math.random() - 0.5) * 6;
        s.vx = clamp(s.vx, -16, 16);
        s.vy = clamp(s.vy, -12, 12);
      }
      logLine(state, `Sol ${state.sol} — storm fronts shift across the Reach.`);
    }
  }
  if (state.timeLeft <= 0 && state.mode !== 'end') {
    state.timeLeft = 0;
    expireClock(state);
    refreshEnd();
    show('end-screen', true);
    sound.soundFile();
  }
}

// Keep the contract board honest with the expedition state: called after any
// staged scene (or bulk state change) sets counts directly instead of through
// the action functions that normally update contracts.
export function syncContracts(state) {
  const values = {
    chart: state.worldsCharted,
    beacons: state.beaconsLit,
    salvage: state.derelictsSalvaged,
    relics: state.relics,
    samples: state.samples,
  };
  for (const c of state.contracts) {
    c.have = values[c.id] ?? 0;
    c.done = c.have >= c.target;
  }
}

// ---- staged screenshot scenes ----

function setupShot(shot) {
  const chartSome = (n) => {
    for (let i = 0; i < n; i++) {
      const w = state.worlds[i];
      w.charted = true;
      state.worldsCharted += 1;
      state.ember += w.ember;
    }
  };
  if (shot === 'start') {
    state.mode = 'title';
    state.camera = { x: CONFIG.reachWidth / 2, y: CONFIG.reachHeight / 2, zoom: 0.42 };
    logLine(state, 'The Cinder Reach: 24 worlds, 8 lantern beacons, 6 lost derelicts, 4 storm cells.');
    logLine(state, 'Chart 18 worlds, light the chain, salvage the lost — then file at Cinderhome.');
    show('title-screen', true);
  } else if (shot === 'play') {
    state.mode = 'fly';
    state.started = true;
    state.sol = 7;
    state.timeLeft = (CONFIG.solsTotal - 6) * CONFIG.solSeconds + 9;
    state.ship.fuel = 62;
    state.ship.hull = 88;
    state.credits = 486;
    state.creditsEarned = 366;
    state.samples = 12;
    state.stagedThrust = true;
    chartSome(6);
    state.beacons[0].lit = true;
    state.beacons[1].lit = true;
    state.beacons[2].lit = true;
    state.beaconsLit = 3;
    state.derelicts[0].salvaged = true;
    state.derelictsSalvaged = 1;
    const target = state.worlds[9];
    state.ship.x = target.x - 520;
    state.ship.y = target.y + 130;
    state.ship.vx = 130;
    state.ship.vy = 55;
    state.ship.angle = 0.5;
    state.plot = plotCourse(state, target);
    state.scanAnim = { x: target.x, y: target.y, r: target.radius, t: 0.25, loop: true };
    state.storms[0].x = state.ship.x + 420;
    state.storms[0].y = state.ship.y - 160;
    state.inStorm = false;
    state.camera = { x: state.ship.x + 140, y: state.ship.y - 40, zoom: 1 };
    syncContracts(state);
    logLine(state, 'Charted Pell — sun glass, uncommon (+5 ember, +30 cr).');
    logLine(state, `Course plotted to ${target.name} — ETA ${state.plot.eta}s, fuel ~${state.plot.fuel}.`);
    logLine(state, 'Lantern beacon 3 lit — the chain grows (+25 cr).');
    logLine(state, 'Salvaged wreck of the Pale Lantern — +61 cr, +4 ember.');
    logLine(state, 'Storm cell drifting toward the route — give it room.');
    show('title-screen', false);
  } else if (shot === 'rover') {
    state.mode = 'fly';
    state.started = true;
    state.sol = 12;
    const relicWorld = state.worlds.find((w) => w.hasRelic);
    state.ship.x = relicWorld.x + relicWorld.radius + 30;
    state.ship.y = relicWorld.y;
    chartSome(11);
    landRover(state);
    const r = state.rover;
    r.x = 1180;
    r.vx = 60;
    r.y = terrainHeight(r.phases, 1180);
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
    state.camera = { x: state.ship.x, y: state.ship.y, zoom: 1 };
    syncContracts(state);
    logLine(state, 'Sample dug up (+6 cr). A golden hum under the dirt — the relic is close.');
    show('title-screen', false);
  } else if (shot === 'end') {
    state.mode = 'end';
    state.started = true;
    state.filed = true;
    state.sol = 27;
    state.timeLeft = 3 * CONFIG.solSeconds + 12;
    state.worldsCharted = 21;
    state.worlds.forEach((w, i) => { if (i < 21) w.charted = true; });
    state.beaconsLit = 8;
    state.beacons.forEach((b) => { b.lit = true; });
    state.derelictsSalvaged = 5;
    state.derelicts.forEach((d, i) => { if (i < 5) d.salvaged = true; });
    state.relics = 3;
    state.samples = 40;
    state.ember = 96;
    state.credits = 1624;
    state.creditsEarned = 1504;
    state.grade = 'S';
    state.endReason = 'CHART FILED';
    state.endStats = {
      worlds: 21, beacons: 8, derelicts: 5, relics: 3, samples: 40, ember: 96,
      credits: 1624, contractPayout: 1200, solsUsed: 27, grade: 'S',
    };
    state.camera = { x: state.port.x, y: state.port.y, zoom: 0.6 };
    syncContracts(state);
    logLine(state, 'Chart filed at Cinderhome — 21/24 worlds, 1200 cr in contract payouts.');
    logLine(state, 'RELIC recovered on Durnholt — an Old Ember, humming (+150 cr).');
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
    check('sector: 24 worlds, 6 derelicts, 8 beacons, 4 storms',
      t.worlds.length === 24 && t.derelicts.length === 6 && t.beacons.length === 8 && t.storms.length === 4);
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
    check('dock: docks at Cinderhome', dockPort(t).startsWith('Docked') && t.mode === 'docked');
    check('refuel: buys fuel at the depot', refuel(t, 999).startsWith('Refuelled') && t.ship.fuel > 40);
    undock(t);
    const lw = t.worlds.find((w) => w.landable);
    t.ship.x = lw.x + lw.radius + 10;
    t.ship.y = lw.y;
    check('rover: lands on a world', landRover(t).startsWith('Landed') && t.mode === 'rover');
    const node = t.rover.nodes[0];
    t.rover.x = node.x;
    t.rover.y = terrainHeight(t.rover.phases, node.x);
    stepRover(t, { thrust: false, left: false, right: false, brake: false }, 0.1);
    check('rover: digs a sample', collectSample(t).startsWith('Sample') && t.samples >= 1);
    liftOff(t);
    const d0 = t.derelicts[0];
    t.ship.x = d0.x;
    t.ship.y = d0.y;
    check('salvage: strips a derelict', salvageDerelict(t).startsWith('Salvaged') && t.derelictsSalvaged === 1);
    const b0 = t.beacons[0];
    t.ship.x = b0.x;
    t.ship.y = b0.y;
    check('beacon: lights a lantern', lightBeacon(t).startsWith('Beacon') && t.beaconsLit === 1);
    const s0 = t.storms[0];
    t.ship.x = s0.x;
    t.ship.y = s0.y;
    const hull0 = t.ship.hull;
    stepShip(t, { thrust: false, left: false, right: false, brake: false }, 1);
    check('storm: drains hull inside a cell', t.inStorm && t.ship.hull < hull0);
    for (const w of t.worlds) {
      if (t.worldsCharted >= 18) break;
      if (w.charted) continue;
      t.ship.x = w.x + w.radius + 10;
      t.ship.y = w.y;
      scanWorld(t);
    }
    t.ship.x = t.port.x + 20;
    t.ship.y = t.port.y;
    dockPort(t);
    check('file: files the chart with 18+ worlds', fileChart(t) === 'CHART FILED' && t.mode === 'end');
    const t2 = newExpedition(7);
    expireClock(t2);
    check('clock: expiry ends the run', t2.mode === 'end' && t2.endReason === 'EXPEDITION LOST');
  } catch (err) {
    results.push(`FAIL exception: ${err.message}`);
  }
  const passed = results.filter((r) => r.startsWith('PASS')).length;
  const summary = `SELFTEST ${passed}/${results.length} ${passed === results.length ? 'PASS' : 'FAIL'}`;
  document.title = summary;
  const el = $('selftest');
  if (el) {
    el.textContent = `${summary} — ${results.join(' | ')}`;
    el.style.display = 'block';
  }
}

// ---- main loop ----

let lastTime = performance.now();
let thrustSoundAt = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  handleActionKeys();

  if (!state.paused && state.started && state.mode !== 'end' && state.mode !== 'docked' && state.mode !== 'title') {
    stepStorms(state, dt);
    if (state.mode === 'fly') {
      const note = stepShip(state, input.held, dt);
      if (note === 'hull') {
        endRunHullLost();
      } else {
        clearPlotIfArrived(state);
        stepClock(dt);
        if (input.held.thrust && now - thrustSoundAt > 400) {
          thrustSoundAt = now;
          sound.soundThrust();
        }
      }
    } else if (state.mode === 'rover') {
      stepRover(state, input.held, dt);
      stepClock(dt);
    }
  }

  // Camera follows the ship; the title holds the whole Reach in frame.
  if (state.mode === 'title') {
    state.camera.x = CONFIG.reachWidth / 2;
    state.camera.y = CONFIG.reachHeight / 2;
    state.camera.zoom = 0.42;
  } else if (state.mode !== 'end' || SHOT === 'end') {
    const targetZoom = state.mode === 'rover' ? 1 : 1;
    const tx = state.mode === 'rover' ? state.ship.x : state.ship.x;
    const ty = state.mode === 'rover' ? state.ship.y : state.ship.y;
    state.camera.x += (tx - state.camera.x) * 0.08;
    state.camera.y += (ty - state.camera.y) * 0.08;
    state.camera.zoom += (targetZoom - state.camera.zoom) * 0.08;
  }

  if (state.mode === 'rover' && state.rover) {
    drawRover(ctx, state, time);
  } else {
    const thrusting = state.mode === 'fly' && (input.held.thrust || state.stagedThrust);
    drawSpace(ctx, state, time, thrusting);
  }
  $('minimap').style.display = state.mode === 'rover' ? 'none' : 'block';
  if (state.mode !== 'rover') drawMinimap(miniCtx, state);
  refreshHud();
  requestAnimationFrame(frame);
}

// ---- depot buttons ----

$('depot-refuel').addEventListener('click', () => {
  $('depot-msg').textContent = refuel(state, 999);
  refreshDepot();
});
$('depot-repair').addEventListener('click', () => {
  $('depot-msg').textContent = repairHull(state);
  refreshDepot();
});
$('depot-file').addEventListener('click', () => {
  const msg = fileChart(state);
  if (state.mode === 'end') {
    show('depot-screen', false);
    refreshEnd();
    show('end-screen', true);
    sound.soundFile();
  } else {
    $('depot-msg').textContent = msg;
  }
});
$('depot-undock').addEventListener('click', () => {
  show('depot-screen', false);
  undock(state);
});
$('again-btn').addEventListener('click', () => {
  location.search = `?seed=${SEED}`;
});
$('title-begin').addEventListener('click', () => beginExpedition());

if (SELFTEST) {
  runSelfTest();
} else if (SHOT) {
  setupShot(SHOT);
}
show('title-screen', state.mode === 'title');
requestAnimationFrame(frame);
