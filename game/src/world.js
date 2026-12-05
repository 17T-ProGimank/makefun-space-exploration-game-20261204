'use strict';
/* GLOAMREACH — world.js
   Sector state, ship physics, mission rules, discovery log, contracts,
   codex. Owns the global game state `S` and the per-frame simulation. */

let S = null;

function dist(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function newGame(seed) {
  const worlds = jitterWorlds(seed, WORLD_DEFS).map((d) => ({
    id: d.id, name: d.name, type: d.type, x: d.x, y: d.y, r: d.r,
    color: d.color, band1: d.band1, band2: d.band2, band3: d.band3, band4: d.band4,
    landColor: d.landColor, landable: d.landable, scoopable: !!d.scoopable,
    rarity: d.rarity, resource: d.resource, find: d.find, flavour: d.flavour,
    relic: d.relic || null, scanned: false, charted: false, relicTaken: false,
  }));
  const g = {
    seed,
    mode: 'title',           // title | orbit | rover | end | failed
    ending: null,            // {kind:'complete'|'partial'|'clock'|'hull', ...}
    time: 0,                 // seconds elapsed in mission
    sol: 1,
    paused: false,
    frozen: false,           // staged shots: render but do not simulate
    animT: 0,
    ship: {
      x: PORT_GLOAM.x + 120, y: PORT_GLOAM.y - 60,
      vx: 0, vy: 0, angle: -0.6,
      fuel: CFG.FUEL_TANK, maxFuel: CFG.FUEL_TANK,
      hull: 100, heat: 0, flame: false,
    },
    credits: 0,
    samples: 0,
    relics: [],              // relic names recovered
    worlds,
    stars: generateStars(seed, 340, CFG.SECTOR_W, CFG.SECTOR_H),
    nebulae: generateNebulae(seed, 7),
    log: [],
    contracts: CONTRACT_DEFS.map((c) => ({
      id: c.id, name: c.name, desc: c.desc, target: c.target, reward: c.reward,
      progress: 0, done: false, paid: false,
    })),
    refits: { tank: false, heatsink: false, scanner: false },
    plot: null,              // {targetId, dist, eta, fuel, slingshot}
    selected: null,
    rover: null,             // {worldId, world, x, vx, y, vy, onGround, phase, sites, collected}
    docked: false,
    scooping: false,
    assistReady: true,
    message: '',
    messageT: 0,
    stats: { distance: 0, scans: 0, scoops: 0, assists: 0 },
    cam: { x: PORT_GLOAM.x + 120, y: PORT_GLOAM.y - 60, zoom: 0.62 },
    _alarmAt: 0,
    _logCount: 0,
  };
  addLogTo(g, 'SS Ember Kite clears Port Gloam. The Ember Tide is open — 24 sols to chart it.', 'story');
  addLogTo(g, 'Guild brief: chart 6 worlds, recover 3 relics, bring home 40 samples. File the chart at Port Gloam before Sol 24.', 'story');
  return g;
}

function addLogTo(g, text, kind) {
  g.log.unshift({ text, kind: kind || 'info', sol: Math.max(1, Math.floor(g.sol)) });
  if (g.log.length > 40) g.log.pop();
  g._logCount++;
}

function addLog(text, kind) { if (S) addLogTo(S, text, kind); }

function showMessage(text, dur) {
  if (!S) return;
  S.message = text;
  S.messageT = dur || 3.2;
}

function worldById(id) {
  return S.worlds.find((w) => w.id === id) || null;
}

function veskara() { return worldById('veskara'); }

function chartedCount() { return S.worlds.filter((w) => w.charted).length; }

function scanRange() { return S.refits.scanner ? CFG.SCAN_RANGE * 2 : CFG.SCAN_RANGE; }

function nearestWorld(x, y, maxD) {
  let best = null, bestD = Infinity;
  for (const w of S.worlds) {
    const d = dist(x, y, w.x, w.y) - w.r;
    if (d < bestD && d < maxD) { best = w; bestD = d; }
  }
  return best;
}

function updateContracts() {
  const byId = {};
  for (const c of S.contracts) byId[c.id] = c;
  byId.chart.progress = chartedCount();
  byId.relics.progress = S.relics.length;
  byId.samples.progress = S.samples;
  for (const c of S.contracts) {
    if (!c.done && c.progress >= c.target) {
      c.done = true;
      addLog('CONTRACT COMPLETE — ' + c.name + ': +' + c.reward + ' cr at filing.', 'contract');
    }
  }
}

function contractRewardsDue() {
  let total = 0;
  for (const c of S.contracts) if (c.done && !c.paid) total += c.reward;
  return total;
}

function payContracts() {
  let total = 0;
  for (const c of S.contracts) {
    if (c.done && !c.paid) { c.paid = true; total += c.reward; }
  }
  S.credits += total;
  return total;
}

function setEnding(kind, detail) {
  if (S.mode === 'end' || S.mode === 'failed') return;
  const bonus = (kind === 'complete' || kind === 'partial') ? payContracts() : 0;
  S.ending = {
    kind,
    detail: detail || '',
    charted: chartedCount(),
    relics: S.relics.slice(),
    samples: S.samples,
    credits: S.credits,
    contractBonus: bonus,
    solsUsed: Math.min(CFG.MISSION_SOLS, Math.floor(S.sol)),
  };
  S.mode = (kind === 'complete' || kind === 'partial') ? 'end' : 'failed';
  S.docked = false;
  if (kind === 'complete') Sfx.win();
}

/* ---- simulation ---- */

function updateGame(dt, input) {
  if (!S || S.paused || S.frozen) return;
  if (S.mode !== 'orbit' && S.mode !== 'rover') return;
  S.animT += dt;

  /* Mission clock. */
  S.time += dt;
  S.sol = 1 + S.time / CFG.SOL_SECONDS;
  if (S.sol > CFG.MISSION_SOLS) {
    setEnding('clock', 'Sol 24 passed with the chart unfiled. The Guild recalls the Kite.');
    return;
  }
  if (S.messageT > 0) S.messageT -= dt;

  if (S.mode === 'orbit') updateOrbit(dt, input);
  else updateRover(dt, input);

  /* Camera follows the ship / rover. */
  const focus = S.mode === 'orbit'
    ? { x: S.ship.x, y: S.ship.y }
    : { x: S.rover.x * 0.55 + 640, y: S.rover.y };
  S.cam.x += (focus.x - S.cam.x) * Math.min(1, dt * 3);
  S.cam.y += (focus.y - S.cam.y) * Math.min(1, dt * 3);
  S.cam.zoom += (((S.mode === 'rover') ? 1 : 0.62) - S.cam.zoom) * Math.min(1, dt * 2);
}

function updateOrbit(dt, input) {
  const sh = S.ship;
  sh.flame = false;

  if (input.thrust && sh.fuel > 0) {
    sh.vx += Math.cos(sh.angle) * CFG.THRUST_ACCEL * dt;
    sh.vy += Math.sin(sh.angle) * CFG.THRUST_ACCEL * dt;
    sh.fuel = Math.max(0, sh.fuel - CFG.THRUST_FUEL * dt);
    sh.flame = true;
    Sfx.thrustTick(performance.now());
  }
  if (input.left) sh.angle -= CFG.ROT_SPEED * dt;
  if (input.right) sh.angle += CFG.ROT_SPEED * dt;
  if (input.brake) {
    sh.vx *= Math.pow(0.25, dt);
    sh.vy *= Math.pow(0.25, dt);
    sh.fuel = Math.max(0, sh.fuel - CFG.BRAKE_FUEL * dt);
  }

  /* Soft speed cap + drag. */
  const sp = Math.hypot(sh.vx, sh.vy);
  if (sp > CFG.MAX_SPEED) {
    sh.vx *= CFG.MAX_SPEED / sp;
    sh.vy *= CFG.MAX_SPEED / sp;
  }
  const dragF = Math.pow(1 - CFG.DRAG, dt * 60);
  sh.vx *= dragF; sh.vy *= dragF;

  /* Veskara gravity + slingshot assist. */
  const vk = veskara();
  const dv = dist(sh.x, sh.y, vk.x, vk.y);
  if (dv < CFG.VESKARA_GRAVITY_R && dv > vk.r * 0.9) {
    const a = Math.min(320, CFG.VESKARA_GRAVITY_K / (dv * dv));
    sh.vx += ((vk.x - sh.x) / dv) * a * dt;
    sh.vy += ((vk.y - sh.y) / dv) * a * dt;
  }
  if (dv < CFG.ASSIST_RADIUS && sp > 140 && S.assistReady) {
    const n = Math.max(1, sp);
    sh.vx += (sh.vx / n) * CFG.ASSIST_BOOST;
    sh.vy += (sh.vy / n) * CFG.ASSIST_BOOST;
    S.assistReady = false;
    S.stats.assists++;
    addLog('GRAVITY ASSIST — Veskara flings the Kite onward. Free velocity, heat rising.', 'assist');
    showMessage('GRAVITY ASSIST +75 Δv — Veskara lends you her spin');
    Sfx.assist();
  }
  if (dv > CFG.VESKARA_GRAVITY_R + 80) S.assistReady = true;

  /* Scoop / skim Veskara's upper atmosphere. */
  S.scooping = false;
  if (dv < CFG.VESKARA_ATMO) {
    S.scooping = true;
    const heatMul = S.refits.heatsink ? 0.5 : 1;
    sh.fuel = Math.min(sh.maxFuel, sh.fuel + CFG.SCOOP_RATE * dt);
    sh.heat = Math.min(130, sh.heat + CFG.HEAT_RATE * heatMul * dt);
    S.stats.scoops += dt;
    if (sh.fuel >= sh.maxFuel - 0.5) showMessage('TANK FULL — pull out before the heat cooks you', 1.2);
  } else {
    const coolMul = S.refits.heatsink ? 1.8 : 1;
    sh.heat = Math.max(0, sh.heat - CFG.HEAT_COOL * coolMul * dt);
  }

  /* Overheat damages the hull. */
  if (sh.heat >= CFG.OVERHEAT) {
    sh.hull -= 7 * dt;
    if (S.animT - S._alarmAt > 0.9) { S._alarmAt = S.animT; Sfx.alarm(); }
    showMessage('OVERHEAT — hull burning! Pull out of the Tide!', 1.0);
    if (sh.hull <= 0) {
      sh.hull = 0;
      setEnding('hull', 'The Ember Kite burned up skimming Veskara. The Tide keeps its own.');
      return;
    }
  }

  sh.x += sh.vx * dt;
  sh.y += sh.vy * dt;
  S.stats.distance += Math.hypot(sh.vx, sh.vy) * dt;

  /* Sector bounds: soft bounce. */
  if (sh.x < 40) { sh.x = 40; sh.vx = Math.abs(sh.vx) * 0.5; }
  if (sh.x > CFG.SECTOR_W - 40) { sh.x = CFG.SECTOR_W - 40; sh.vx = -Math.abs(sh.vx) * 0.5; }
  if (sh.y < 40) { sh.y = 40; sh.vy = Math.abs(sh.vy) * 0.5; }
  if (sh.y > CFG.SECTOR_H - 40) { sh.y = CFG.SECTOR_H - 40; sh.vy = -Math.abs(sh.vy) * 0.5; }
}

function updateRover(dt, input) {
  const r = S.rover;
  const ACC = 420, MAXV = 260;
  if (input.left) r.vx -= ACC * dt;
  if (input.right) r.vx += ACC * dt;
  r.vx *= Math.pow(0.12, dt); /* rolling friction */
  if (r.vx > MAXV) r.vx = MAXV;
  if (r.vx < -MAXV) r.vx = -MAXV;
  r.x += r.vx * dt;
  if (r.x < 60) { r.x = 60; r.vx = 0; }
  if (r.x > 2960) { r.x = 2960; r.vx = 0; }

  /* Hop. */
  if (input.up && r.onGround) { r.vy = -300; r.onGround = false; }
  r.vy += 900 * dt;
  r.y += r.vy * dt;
  const ground = terrainHeight(r.phase, r.x);
  if (r.y >= ground) { r.y = ground; r.vy = 0; r.onGround = true; }

  /* Vents scald the rover (hull damage). */
  for (const v of r.sites.vents) {
    if (Math.abs(r.x - v.x) < v.w / 2 + 14 && r.onGround) {
      S.ship.hull -= 9 * dt;
      if (S.animT - S._alarmAt > 0.9) { S._alarmAt = S.animT; Sfx.alarm(); }
      showMessage('VENT — the rover is scalding! Drive clear!', 1.0);
      if (S.ship.hull <= 0) {
        S.ship.hull = 0;
        setEnding('hull', 'The rover burned out in a vent field on ' + r.world.name + '. The Kite never came home.');
        return;
      }
    }
  }
}
