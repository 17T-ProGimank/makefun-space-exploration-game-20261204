// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between title, play, paused, complete and failed screens.
//
// ?seed=N fixes the galaxy. ?shot=start|play|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. With no query, the game plays normally with a fresh galaxy each load.
import { FIELD, MISSION, PALETTE, STEP, rankTitle } from './config.js';
import { createWorld, EVENT_COMPLETE, EVENT_FAILED, EVENT_HARVEST, EVENT_RELIC, EVENT_SCAN, EVENT_STRANDED, PHASE_DONE, PHASE_FAIL, PHASE_PLAY, PHASE_TITLE, clockText } from './world.js';
import { ACTION_CONFIRM, ACTION_DOCK, ACTION_PAUSE, ACTION_REFUEL, ACTION_RESCUE, ACTION_RESTART, ACTION_SCAN, createInput } from './input.js';
import { createCamera, drawMinimap, drawScene, fitCamera, followCamera } from './render.js';
import { courseEstimate, nextUnsurveyed, refuel, rescueTow, tryDock, tryScan, undock } from './scan.js';
import { createSound } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const world = createWorld(seed);
const camera = createCamera();
const sound = createSound();

const el = (id) => document.getElementById(id);
const hud = {
  fuelBar: el('fuel-bar'),
  fuelText: el('fuel-text'),
  credits: el('credits'),
  ore: el('ore'),
  clock: el('clock'),
  surveyed: el('surveyed'),
  objective: el('objective'),
  log: el('log'),
  course: el('course'),
  prompt: el('prompt'),
  titleScreen: el('title-screen'),
  pauseScreen: el('pause-screen'),
  endScreen: el('end-screen'),
  endTitle: el('end-title'),
  endStats: el('end-stats'),
  endReason: el('end-reason'),
  status: el('status'),
};

/** Convert a logical canvas point (what the mouse reports) to galaxy coordinates. */
function screenToWorld(sx, sy) {
  return {
    x: camera.x + (sx - FIELD.width / 2) / camera.zoom,
    y: camera.y + (sy - FIELD.height / 2) / camera.zoom,
  };
}

const input = createInput(canvas, screenToWorld);

/** Size the canvas to the window while keeping the 1280x800 logical field intact. */
function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

function showOverlay(which) {
  hud.titleScreen.classList.toggle('hidden', which !== 'title');
  hud.pauseScreen.classList.toggle('hidden', which !== 'pause');
  hud.endScreen.classList.toggle('hidden', which !== 'end');
}

function announce(message) {
  hud.status.textContent = message;
}

/** Refresh every HUD number, the log and the contextual prompt from the world state. */
function updateHud() {
  const state = world.state;
  const timeLeft = Math.max(0, MISSION.timeLimit - state.elapsed);
  const minutes = Math.floor(timeLeft / 60);
  const seconds = Math.floor(timeLeft % 60);
  hud.clock.textContent = `⏱ ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  hud.clock.classList.toggle('danger', timeLeft < 60);
  hud.surveyed.textContent = `${state.surveyed} / ${MISSION.surveyTarget} SURVEYED`;
  hud.credits.textContent = `◈ ${state.credits} CR`;
  hud.ore.textContent = `⬡ ${state.ore} ORE`;
  const fuelPercent = Math.round((state.fuel / MISSION.fuelMax) * 100);
  hud.fuelBar.style.width = `${fuelPercent}%`;
  hud.fuelBar.classList.toggle('low', state.fuel < 25);
  hud.fuelText.textContent = `FUEL ${Math.round(state.fuel)} / ${MISSION.fuelMax}`;
  hud.objective.textContent =
    state.surveyed >= MISSION.surveyTarget
      ? 'SURVEY COMPLETE — RETURN TO STARFALL STATION'
      : `SURVEY ${MISSION.surveyTarget} OF 9 WORLDS, THEN RETURN HOME — ${state.surveyed} DONE`;

  const recent = state.log.slice(-6);
  hud.log.innerHTML = recent
    .map((entry) => `<li class="log-${entry.kind}"><span class="log-time">${entry.time}</span> ${entry.text}</li>`)
    .join('');

  if (state.course !== null) {
    const estimate = courseEstimate(world, state.course);
    hud.course.innerHTML =
      `<strong>COURSE → ${state.course.name.toUpperCase()}</strong> · ${state.course.resource} · ` +
      `ETA ${estimate.eta}s · fuel ≈ ${estimate.fuel} · ${estimate.distance.toLocaleString('en-US')} units`;
    hud.course.classList.remove('hidden');
  } else {
    hud.course.classList.add('hidden');
  }

  let prompt = '';
  if (state.phase !== PHASE_PLAY || state.paused) {
    prompt = '';
  } else {
    const dockable = world.dockablePlanet();
    const scannable = world.scannablePlanet();
    if (state.docked !== null) {
    prompt = state.docked.harvested
      ? 'F — UNDOCK · R — REFUEL' + (state.docked.kind === 'ice' ? ' (CHEAP ICE FUEL)' : '')
      : `HARVESTING ${state.docked.resource.toUpperCase()}… · F — UNDOCK`;
  } else if (dockable !== null) {
    prompt = `F — DOCK AT ${dockable.name.toUpperCase()}`;
  } else if (scannable !== null) {
    prompt = scannable.surveyed
      ? `E — SCAN ${scannable.name.toUpperCase()} (ALREADY SURVEYED — FLY CLOSER TO DOCK)`
      : `E — SCAN ${scannable.name.toUpperCase()} · ${scannable.resource.toUpperCase()}`;
  } else if (world.distanceToStation() < 120 && state.fuel < MISSION.fuelMax) {
    prompt = 'R — REFUEL AT STARFALL STATION (15 CR / 30 FUEL)';
  } else if (state.stranded) {
    prompt = 'OUT OF FUEL — G — RESCUE TOW (40 CR)';
  }
  }
  hud.prompt.textContent = prompt;
  hud.prompt.classList.toggle('hidden', prompt === '');
  drawMinimap(minimap, state);
}

/** Fill the end screen with the mission tally and show it. */
function showEndScreen(won) {
  const state = world.state;
  const timeLeft = Math.max(0, Math.round(MISSION.timeLimit - state.elapsed));
  if (won) {
    hud.endTitle.textContent = '★ MISSION COMPLETE ★';
    hud.endTitle.className = 'win';
    hud.endReason.textContent = `Rank: ${rankTitle(state.credits)} — the survey board is yours.`;
  } else {
    hud.endTitle.textContent = '✕ MISSION FAILED';
    hud.endTitle.className = 'lose';
    hud.endReason.textContent = state.failReason;
  }
  hud.endStats.innerHTML =
    `Worlds surveyed <strong>${state.surveyed} / 9</strong> · ` +
    `Credits earned <strong>${state.credits}</strong> · ` +
    `Ore hauled <strong>${state.ore}</strong> · ` +
    `Time ${won ? 'to spare' : 'used'} <strong>${clockText(won ? timeLeft : state.elapsed)}</strong>`;
  showOverlay('end');
  announce(won ? 'Mission complete.' : `Mission failed. ${state.failReason}`);
}

/** Start a fresh mission from the title or end screen. */
function startMission() {
  world.reset();
  const state = world.state;
  state.phase = PHASE_PLAY;
  followCamera(camera, state.ship);
  state.addLog('MISSION BRIEFING — Survey 6 of 9 worlds, then return to Starfall Station.', 'info');
  state.addLog('Fuel is life: thrust burns it. Refuel at the station (15 cr) or on Thalassa ice (5 cr).', 'info');
  state.addLog('Click a planet to plot a course. Press E to scan in range, F to dock and harvest.', 'info');
  showOverlay(null);
  updateHud();
  announce('Playing. Survey 6 worlds and return home before the clock runs out.');
}

function handleActions() {
  const state = world.state;
  const actions = input.takeActions();
  if (actions !== 0) sound.unlock();
  if (actions & ACTION_CONFIRM) {
    if (state.phase === PHASE_TITLE || state.phase === PHASE_DONE || state.phase === PHASE_FAIL) startMission();
    return;
  }
  if (actions & ACTION_RESTART) {
    if (state.phase === PHASE_PLAY || state.phase === PHASE_DONE || state.phase === PHASE_FAIL) startMission();
    return;
  }
  if (state.phase !== PHASE_PLAY) return;
  if (actions & ACTION_PAUSE) {
    if (state.paused) {
      state.paused = false;
      showOverlay(null);
      announce('Playing.');
    } else {
      state.paused = true;
      showOverlay('pause');
      announce('Paused.');
    }
    return;
  }
  if (state.paused) return;
  if (actions & ACTION_SCAN) {
    const result = tryScan(world);
    if (result !== null) {
      sound.scanPing();
      if (!result.already) sound.discoveryChime();
    }
  }
  if (actions & ACTION_DOCK) {
    if (state.docked !== null) {
      undock(world);
      sound.dockClunk();
    } else {
      const result = tryDock(world);
      if (result !== null) sound.dockClunk();
    }
  }
  if (actions & ACTION_REFUEL) refuel(world);
  if (actions & ACTION_RESCUE) rescueTow(world);
}

/** Click a planet to plot a course to it; click empty space to clear the course. */
function handleClick() {
  const state = world.state;
  const point = input.takeClick();
  if (point === null || state.phase !== PHASE_PLAY || state.paused) return;
  sound.unlock();
  let best = null;
  let bestDistance = Infinity;
  for (const planet of state.galaxy.planets) {
    const d = Math.hypot(point.x - planet.x, point.y - planet.y);
    if (d < planet.radius + 24 && d < bestDistance) {
      bestDistance = d;
      best = planet;
    }
  }
  if (best !== null) {
    state.course = best;
    const estimate = courseEstimate(world, best);
    state.addLog(`Course plotted to ${best.name} — ETA ${estimate.eta}s, fuel ≈ ${estimate.fuel}.`, 'info');
    sound.scanPing();
  } else {
    state.course = null;
  }
  updateHud();
}

/** Steer toward the mouse while it is held: the ship turns, then thrusts. */
function mouseSteering(controls) {
  if (!input.mouse.down || world.state.phase !== PHASE_PLAY) return controls;
  const target = screenToWorld(input.mouse.x, input.mouse.y);
  const ship = world.state.ship;
  const wanted = Math.atan2(target.y - ship.y, target.x - ship.x);
  let diff = wanted - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return { thrust: 1, turn: Math.max(-1, Math.min(1, diff * 2.5)), brake: false };
}

function stepWorld() {
  const state = world.state;
  if (state.phase !== PHASE_PLAY || state.paused) return;
  let controls = input.controls();
  if (state.docked !== null) controls = { thrust: 0, turn: 0, brake: false };
  else controls = mouseSteering(controls);
  const events = world.step(STEP, controls);
  state.ship.thrusting = controls.thrust > 0 && state.fuel > 0;
  sound.setThrust(state.ship.thrusting);
  if (events & EVENT_SCAN) sound.discoveryChime();
  if (events & EVENT_HARVEST) sound.discoveryChime();
  if (events & EVENT_RELIC) announce('Long-range scan unlocked.');
  if (events & EVENT_STRANDED) sound.alarm();
  if (events & EVENT_COMPLETE) showEndScreen(true);
  else if (events & EVENT_FAILED) {
    sound.alarm();
    showEndScreen(false);
  }
  // Expire scan-ring effects after their life, even while paused.
  for (let i = state.effects.length - 1; i >= 0; i -= 1) {
    if (state.effects[i].age > 1.2) state.effects.splice(i, 1);
  }
}

function runGame() {
  let last = performance.now();
  let accumulator = 0;
  let time = 0;
  showOverlay('title');
  updateHud();
  announce('Starfall Survey. Press Enter or click to start.');

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    handleActions();
    handleClick();
    if (world.state.phase === PHASE_TITLE) {
      fitCamera(camera);
    } else if (world.state.phase === PHASE_PLAY && !world.state.paused) {
      followCamera(camera, world.state.ship);
    }
    if (world.state.phase === PHASE_PLAY || world.state.phase === PHASE_TITLE) {
      accumulator += dt;
      while (accumulator >= STEP && world.state.phase === PHASE_PLAY) {
        stepWorld();
        accumulator -= STEP;
      }
      if (world.state.phase === PHASE_TITLE) accumulator = 0;
    } else {
      accumulator = 0;
    }
    drawScene(ctx, world.state, camera, time, dt);
    updateHud();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.state.phase === PHASE_PLAY && !world.state.paused) {
      world.state.paused = true;
      showOverlay('pause');
      announce('Paused.');
    }
  });
  canvas.addEventListener('mousedown', () => {
    if (world.state.phase === PHASE_TITLE) startMission();
  });
  requestAnimationFrame(frame);
}

// ---- Screenshot scenes: deterministic staged states, painted twice. ----

function stageShot(name) {
  world.reset();
  const state = world.state;
  state.phase = PHASE_PLAY;
  fitCamera(camera);
  if (name === 'play') {
    const [veyra, thalassa, nyxara, solmire, brindle] = state.galaxy.planets;
    veyra.surveyed = true;
    thalassa.surveyed = true;
    nyxara.surveyed = true;
    state.surveyed = 3;
    state.credits = 214;
    state.ore = 105;
    state.fuel = 62;
    state.elapsed = 192;
    state.longRange = true;
    state.ship.x = 1980;
    state.ship.y = 640;
    state.ship.angle = Math.atan2(solmire.y - 640, solmire.x - 1980);
    state.ship.vx = 150;
    state.ship.vy = 60;
    state.ship.thrusting = true;
    state.course = brindle;
    state.effects.push({ kind: 'scan', x: solmire.x, y: solmire.y, radius: solmire.radius, age: 0.35 });
    state.addLog('Surveyed Veyra: Ember Ore — worth 120 credits. (1/6 worlds)', 'good');
    state.addLog('Surveyed Thalassa: Glacial Ice — worth 90 credits. (2/6 worlds)', 'good');
    state.addLog('Relic array decoded on Nyxara — long-range scan unlocked (range 250).', 'good');
    state.addLog('Course plotted to Brindle — ETA 4s, fuel ≈ 15.', 'info');
    state.addLog('Scanning Solmire… storm gas signature resolving.', 'info');
  } else if (name === 'end') {
    const [veyra, thalassa, nyxara, solmire, brindle, cindral] = state.galaxy.planets;
    for (const planet of [veyra, thalassa, nyxara, solmire, brindle, cindral]) planet.surveyed = true;
    state.surveyed = 6;
    state.credits = 742;
    state.ore = 320;
    state.fuel = 41;
    state.elapsed = 301;
    state.longRange = true;
    state.ship.x = state.galaxy.station.x + 70;
    state.ship.y = state.galaxy.station.y;
    state.ship.angle = -Math.PI / 2;
    state.phase = PHASE_DONE;
    state.complete = true;
    state.addLog('Surveyed Cindral: Resonant Crystal — worth 180 credits. (6/6 worlds)', 'good');
    state.addLog('Survey complete — 6 worlds charted. Welcome home, Surveyor.', 'good');
    showEndScreen(true);
  } else {
    state.addLog('MISSION BRIEFING — Survey 6 of 9 worlds, then return to Starfall Station.', 'info');
    state.addLog('Fuel is life: thrust burns it. Refuel at the station (15 cr) or on Thalassa ice (5 cr).', 'info');
    state.addLog('Click a planet to plot a course. Press E to scan in range, F to dock and harvest.', 'info');
    state.addLog('Next target: Veyra — Ember Ore. Hold W or the mouse to thrust.', 'info');
  }
  updateHud();
}

function runShot(name) {
  // The title screen is the default HTML state; a staged shot is already in play,
  // so hide every overlay first — the end scene re-opens its own below.
  showOverlay(null);
  stageShot(name);
  let painted = 0;
  function paint() {
    // A fixed scene time keeps the staged frame identical on every paint.
    drawScene(ctx, world.state, camera, 2.5, 0);
    updateHud();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

if (shot) runShot(shot);
else runGame();
