'use strict';
/* GLOAMREACH — scan.js
   The verbs: scan, dock, refuel, refit, landfall, rover harvest,
   relic recovery, filing the chart. */

function distToShip(w) { return dist(S.ship.x, S.ship.y, w.x, w.y); }

function scanTarget() {
  return nearestWorld(S.ship.x, S.ship.y, scanRange());
}

/* E — scan the nearest world in range. Charting = scanning. */
function tryScan() {
  if (!S || S.mode !== 'orbit' || S.docked) return false;
  const w = scanTarget();
  if (!w) {
    showMessage('No world in scan range — close in, or fit the long-range scanner');
    Sfx.error();
    return false;
  }
  if (w.scanned) {
    showMessage(w.name + ' is already charted — ' + w.rarity + ' · ' + w.resource);
    return false;
  }
  w.scanned = true;
  w.charted = true;
  S.credits += CFG.SCAN_CREDITS;
  S.stats.scans++;
  addLog('CHARTED ' + w.name + ' — ' + w.type + ' · ' + w.rarity + ' · ' + w.find + ' (' + w.resource + '). +' + CFG.SCAN_CREDITS + ' cr survey fee.', 'scan');
  addLog('“' + w.flavour + '”', 'flavour');
  if (w.relic) addLog('RELIC SIGNAL on ' + w.name + ' — land the rover and dig where it hums.', 'relic');
  showMessage('CHARTED ' + w.name + ' — ' + w.rarity + ' · ' + w.find);
  updateContracts();
  Sfx.scan();
  return true;
}

/* E — dock at Port Gloam. */
function tryDock() {
  if (!S || S.mode !== 'orbit') return false;
  const d = dist(S.ship.x, S.ship.y, PORT_GLOAM.x, PORT_GLOAM.y);
  if (d > CFG.DOCK_RANGE) {
    showMessage('Port Gloam is out of dock range — close in to the beacon');
    Sfx.error();
    return false;
  }
  S.docked = true;
  S.ship.vx = 0; S.ship.vy = 0;
  addLog('Docked at Port Gloam. The depot smells of ozone and fried dough.', 'dock');
  showMessage('DOCKED — Port Gloam depot open');
  Sfx.dock();
  if (typeof showDepot === 'function') showDepot();
  return true;
}

function undock() {
  S.docked = false;
  if (typeof hideDepot === 'function') hideDepot();
  showMessage('Undocked — the Tide is waiting');
  Sfx.click();
}

/* Depot: refuel. Cost 0.6 cr per unit of fuel. */
function refuelAtDepot() {
  if (!S.docked) return false;
  const missing = S.ship.maxFuel - S.ship.fuel;
  if (missing < 1) { showMessage('Tank is already full'); return false; }
  const cost = Math.ceil(missing * 0.6);
  if (S.credits < cost) {
    showMessage('Not enough credits to refuel (' + cost + ' cr needed)');
    Sfx.error();
    return false;
  }
  S.credits -= cost;
  S.ship.fuel = S.ship.maxFuel;
  addLog('Refuelled at Port Gloam — ' + Math.round(missing) + ' units for ' + cost + ' cr.', 'dock');
  showMessage('REFUELLED — tank full (' + cost + ' cr)');
  Sfx.dock();
  return true;
}

/* Depot: buy a refit. */
function buyRefit(kind) {
  if (!S.docked) return false;
  const def = REFIT_DEFS.find((r) => r.id === kind);
  if (!def) return false;
  if (S.refits[kind]) { showMessage(def.name + ' already fitted'); return false; }
  if (S.credits < def.cost) {
    showMessage('Not enough credits for ' + def.name + ' (' + def.cost + ' cr)');
    Sfx.error();
    return false;
  }
  S.credits -= def.cost;
  S.refits[kind] = true;
  if (kind === 'tank') {
    S.ship.maxFuel += 40;
    S.ship.fuel = S.ship.maxFuel;
  }
  addLog('REFIT — ' + def.name + ' fitted at Port Gloam (' + def.cost + ' cr). ' + def.desc + '.', 'refit');
  showMessage('REFIT FITTED — ' + def.name);
  Sfx.relic();
  return true;
}

/* L — planetfall: drop the rover on a landable world in range. */
function tryLand() {
  if (!S || S.mode !== 'orbit' || S.docked) return false;
  const w = nearestWorld(S.ship.x, S.ship.y, CFG.LAND_RANGE);
  if (!w) {
    showMessage('No landable world in range — close in to a planet');
    Sfx.error();
    return false;
  }
  if (!w.landable) {
    showMessage(w.name + ' has no surface to land on — it is a gas giant. Skim it instead.');
    Sfx.error();
    return false;
  }
  const phase = terrainPhase(S.seed, w.id);
  const sites = generateRoverSites(S.seed, w.id, !!w.relic && !w.relicTaken);
  S.rover = {
    worldId: w.id, world: w,
    x: 420, vx: 0, y: terrainHeight(phase, 420), vy: 0, onGround: true,
    phase, sites, collected: 0,
  };
  S.mode = 'rover';
  S.plot = null;
  addLog('PLANETFALL — rover down on ' + w.name + '. ' + w.type + '. Collect samples (S), mind the vents.', 'land');
  showMessage('PLANETFALL — ' + w.name + ' · drive A/D · S collect · Q lift off');
  Sfx.land();
  return true;
}

/* Q / Esc — lift off from the surface back to orbit. */
function liftOff() {
  if (!S || S.mode !== 'rover' || !S.rover) return false;
  const w = S.rover.world;
  const a = Math.atan2(S.ship.y - w.y, S.ship.x - w.x);
  S.ship.x = w.x + Math.cos(a || 0) * (w.r + 130);
  S.ship.y = w.y + Math.sin(a || 0) * (w.r + 130);
  S.ship.vx = 0; S.ship.vy = 0;
  const got = S.rover.collected;
  addLog('Lift-off from ' + w.name + (got > 0 ? ' with ' + got + ' sample' + (got > 1 ? 's' : '') + ' stowed.' : ' — empty-handed.'), 'land');
  S.rover = null;
  S.mode = 'orbit';
  showMessage('Back in orbit — ' + w.name + ' falls away below');
  Sfx.dock();
  return true;
}

/* S — collect the nearest sample / relic node in rover range. */
function collectSample() {
  if (!S || S.mode !== 'rover' || !S.rover) return false;
  const r = S.rover;
  let best = null, bestD = Infinity;
  for (const n of r.sites.samples) {
    if (n.taken) continue;
    const d = Math.abs(n.x - r.x);
    if (d < bestD) { best = n; bestD = d; }
  }
  if (!best || bestD > 52) {
    showMessage('Nothing to collect here — drive to a glowing node');
    return false;
  }
  best.taken = true;
  r.collected++;
  if (best.kind === 'relic') {
    const w = r.world;
    w.relicTaken = true;
    S.relics.push(w.relic);
    S.credits += CFG.RELIC_CREDITS;
    addLog('RELIC RECOVERED — the ' + w.relic + ' of ' + w.name + '! +' + CFG.RELIC_CREDITS + ' cr. The Guild will want this.', 'relic');
    showMessage('RELIC RECOVERED — ' + w.relic + ' (+' + CFG.RELIC_CREDITS + ' cr)');
    Sfx.relic();
  } else {
    S.samples++;
    S.credits += CFG.SAMPLE_CREDITS;
    addLog('Sample secured on ' + r.world.name + ' — ' + r.world.resource + ' (+' + CFG.SAMPLE_CREDITS + ' cr, ' + S.samples + '/40).', 'sample');
    showMessage('SAMPLE SECURED — ' + r.world.resource + ' (+' + CFG.SAMPLE_CREDITS + ' cr)');
    Sfx.pickup();
  }
  updateContracts();
  return true;
}

/* File the chart at Port Gloam. Win: 6+ charted before Sol 24.
   Filing early with a partial chart is a lesser ending. */
function fileChartAtDepot() {
  if (!S || !S.docked) return false;
  const n = chartedCount();
  if (n >= CFG.CHART_TARGET) {
    addLog('CHART FILED — ' + n + '/8 worlds, ' + S.relics.length + '/3 relics, ' + S.samples + ' samples. The Guild stamps it GLOAMREACH COMPLETE.', 'win');
    setEnding('complete', 'Chart filed at Port Gloam with ' + n + ' of 8 worlds charted.');
  } else {
    addLog('CHART FILED (PARTIAL) — only ' + n + '/8 worlds. The Guild pays for what you brought, and wonders what you missed.', 'win');
    setEnding('partial', 'Chart filed early with only ' + n + ' of 8 worlds charted.');
  }
  if (typeof hideDepot === 'function') hideDepot();
  if (typeof showEnd === 'function') showEnd();
  return true;
}
