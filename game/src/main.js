'use strict';
/* GLOAMREACH — main.js
   Game loop, HUD, staged scenes (?shot=), and the synchronous self-test
   (?selftest=1) that headless checks read from document.title / #selftest. */

const params = new URLSearchParams(location.search);
const SEED = Math.abs(parseInt(params.get('seed') || '1', 10)) || 1;
const SHOT = params.get('shot') || '';
const SELFTEST = params.get('selftest') === '1';

let canvas = null;
let lastLogCount = -1;
let lastHud = '';

function $(id) { return document.getElementById(id); }

function beginGame() {
  if (!S) return;
  Sfx.ensure();
  if (S.mode === 'title') {
    S.mode = 'orbit';
    const t = $('titleOverlay');
    if (t) t.style.display = 'none';
    showMessage('SS Ember Kite is yours. Click a world to plot a course — or burn straight for Veskara.');
    Sfx.dock();
  }
}

/* ---- HUD ---- */

function bar(el, frac, color) {
  if (!el) return;
  el.style.width = Math.max(0, Math.min(100, frac * 100)) + '%';
  el.style.background = color;
}

function updateHud() {
  if (!S) return;
  const sh = S.ship;
  const key = [Math.round(sh.fuel), Math.round(sh.hull), Math.round(sh.heat),
    S.credits, S.samples, S.relics.length, Math.floor(S.sol),
    S.mode, S.docked, S.paused].join('|');
  updatePrompt();
  if (key === lastHud && S._logCount === lastLogCount) return;
  lastHud = key;

  bar($('fuelBar'), sh.fuel / sh.maxFuel, sh.fuel < 25 ? PALETTE.ember : PALETTE.gold);
  bar($('hullBar'), sh.hull / 100, sh.hull < 30 ? PALETTE.ember : PALETTE.teal);
  bar($('heatBar'), sh.heat / 130, sh.heat >= CFG.OVERHEAT ? PALETTE.ember : PALETTE.emberSoft);
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
  set('fuelText', Math.round(sh.fuel) + ' / ' + sh.maxFuel);
  set('hullText', Math.round(sh.hull) + '%');
  set('heatText', Math.round(sh.heat) + '°');
  set('creditsText', S.credits + ' cr');
  set('solText', Math.min(CFG.MISSION_SOLS, Math.floor(S.sol)) + ' / ' + CFG.MISSION_SOLS);
  set('samplesText', S.samples + ' / 40');
  set('relicsText', S.relics.length + ' / 3');
  set('chartText', chartedCount() + ' / 8');
  const clockFrac = Math.min(1, (S.sol - 1) / (CFG.MISSION_SOLS - 1));
  bar($('solBar'), clockFrac, PALETTE.teal);

  /* Discovery log. */
  if (S._logCount !== lastLogCount) {
    lastLogCount = S._logCount;
    const list = $('logList');
    if (list) {
      list.innerHTML = '';
      for (const entry of S.log.slice(0, 8)) {
        const div = document.createElement('div');
        div.className = 'log-entry log-' + entry.kind;
        div.textContent = 'SOL ' + entry.sol + ' — ' + entry.text;
        list.appendChild(div);
      }
    }
    /* Contracts + codex. */
    const cl = $('contractList');
    if (cl) {
      cl.innerHTML = '';
      for (const c of S.contracts) {
        const div = document.createElement('div');
        div.className = 'contract' + (c.done ? ' done' : '');
        div.textContent = (c.done ? '✓ ' : '○ ') + c.name + ' — ' + c.progress + '/' + c.target +
          '  ·  ' + c.reward + ' cr';
        cl.appendChild(div);
      }
    }
    const cx = $('codexList');
    if (cx) {
      cx.innerHTML = '';
      const rows = [
        ['Chart', chartedCount() + ' / 8 worlds'],
        ['Relics', S.relics.length + ' / 3 — ' + (S.relics.join(', ') || 'none yet')],
        ['Samples', S.samples + ' / 40'],
        ['Signals', S.worlds.filter((w) => w.scanned && w.relic && !w.relicTaken).length + ' relic signal(s) open'],
        ['Refits', Object.keys(S.refits).filter((k) => S.refits[k]).map((k) => REFIT_DEFS.find((r) => r.id === k).name).join(', ') || 'none fitted'],
      ];
      for (const [k, v] of rows) {
        const div = document.createElement('div');
        div.className = 'codex-row';
        div.innerHTML = '<b>' + k + '</b> ' + v;
        cx.appendChild(div);
      }
    }
  }
}

function updatePrompt() {
  const prompt = $('prompt');
  if (!prompt || !S) return;
  let text = '';
  if (S.mode === 'title') text = 'Press ENTER or click BEGIN EXPEDITION';
  else if (S.paused) text = 'PAUSED — press P to resume';
  else if (S.mode === 'rover') {
    const r = S.rover;
    const near = r ? r.sites.samples.find((n) => !n.taken && Math.abs(n.x - r.x) <= 52) : null;
    text = near
      ? (near.kind === 'relic' ? '◆ RELIC HERE — press S to recover the ' + r.world.relic : 'SAMPLE IN REACH — press S to collect')
      : 'A/D drive · W hop · S collect · Q lift off';
  } else if (S.mode === 'orbit') {
    if (S.docked) text = 'Docked at Port Gloam — refuel, refit, or file the chart';
    else if (S.scooping) text = 'SKIMMING VESKARA — fuel rising, heat rising. Pull out before 100°!';
    else {
      const wScan = scanTarget();
      const wLand = nearestWorld(S.ship.x, S.ship.y, CFG.LAND_RANGE);
      const dPort = dist(S.ship.x, S.ship.y, PORT_GLOAM.x, PORT_GLOAM.y);
      if (dPort < CFG.DOCK_RANGE) text = 'E — DOCK AT PORT GLOAM';
      else if (wLand && wLand.landable) text = 'L — LANDFALL ON ' + wLand.name + '  ·  E — SCAN ' + wLand.name;
      else if (wScan && !wScan.scanned) text = 'E — SCAN ' + wScan.name + ' (' + wScan.type + ')';
      else if (wScan) text = wScan.name + ' charted — ' + wScan.rarity + ' · click another world to plot a course';
      else if (S.plot) {
        const w = worldById(S.plot.targetId);
        text = 'COURSE → ' + (w ? w.name : '?') + ' · ETA ' + fmtTime(S.plot.eta) +
          ' · FUEL ~' + S.plot.fuel + (S.plot.slingshot ? ' · SLINGSHOT −40% fuel via Veskara' : ' · direct burn');
      } else text = 'W thrust · A/D steer · S brake · click a world to plot a course · E scan in range';
    }
  }
  if (S.messageT > 0 && S.message) text = S.message;
  prompt.textContent = text;
}

/* ---- overlays ---- */

function showDepot() {
  const d = $('depotOverlay');
  if (!d) return;
  d.style.display = 'flex';
  const missing = Math.max(0, Math.round(S.ship.maxFuel - S.ship.fuel));
  const cost = Math.ceil(missing * 0.6);
  const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
  set('depotFuel', 'Tank ' + Math.round(S.ship.fuel) + ' / ' + S.ship.maxFuel + ' — refuel ' + missing + ' units: ' + cost + ' cr');
  set('depotCredits', S.credits + ' cr');
  set('depotChart', 'Chart: ' + chartedCount() + ' / 8 worlds · Relics ' + S.relics.length + ' / 3 · Samples ' + S.samples + ' / 40');
  for (const def of REFIT_DEFS) {
    const b = $('refit-' + def.id);
    if (b) {
      b.textContent = (S.refits[def.id] ? '✓ FITTED — ' : 'BUY — ') + def.name + ' · ' + def.desc + ' · ' + def.cost + ' cr';
      b.disabled = S.refits[def.id];
    }
  }
  const fb = $('fileChartBtn');
  if (fb) fb.textContent = chartedCount() >= CFG.CHART_TARGET
    ? 'FILE THE CHART — ' + chartedCount() + '/8 worlds (complete)'
    : 'FILE THE CHART — ' + chartedCount() + '/8 worlds (partial — lesser ending)';
}

function hideDepot() {
  const d = $('depotOverlay');
  if (d) d.style.display = 'none';
}

function rankTitle(e) {
  if (e.kind === 'complete') {
    if (e.charted === 8 && e.relics.length === 3) return 'MASTER CARTOGRAPHER OF THE TIDE';
    if (e.relics.length === 3) return 'RELIC HUNTER FIRST CLASS';
    return 'GUILD CHARTER — FULL SURVEY';
  }
  if (e.kind === 'partial') return 'JOURNEYMAN SURVEYOR';
  if (e.kind === 'clock') return 'THE TIDE MOVES ON WITHOUT YOU';
  return 'LOST TO THE EMBER TIDE';
}

function showEnd() {
  const ov = $('endOverlay');
  if (!ov || !S.ending) return;
  const e = S.ending;
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set('endTitle', e.kind === 'complete' ? 'CHART FILED — MISSION COMPLETE'
    : e.kind === 'partial' ? 'CHART FILED — PARTIAL SURVEY'
    : 'MISSION FAILED');
  set('endRank', rankTitle(e));
  set('endDetail', e.detail);
  set('endChart', e.charted + ' / 8 worlds charted');
  set('endRelics', e.relics.length + ' / 3 relics — ' + (e.relics.join(', ') || 'none recovered'));
  set('endSamples', e.samples + ' samples delivered');
  set('endCredits', e.credits + ' cr' + (e.contractBonus ? ' (incl. ' + e.contractBonus + ' cr contract bonus)' : ''));
  set('endSols', 'Filed on Sol ' + e.solsUsed + ' of 24');
  const contracts = S.contracts.map((c) => (c.done ? '✓ ' : '○ ') + c.name + ' ' + c.progress + '/' + c.target).join('   ·   ');
  set('endContracts', contracts);
  ov.style.display = 'flex';
}

/* ---- staged scenes (?shot=) ---- */

function setupShot(shot) {
  /* The title overlay is visible by default in the HTML; only the title
     scene (and a plain load) keeps it. */
  const t = $('titleOverlay');
  if (t) t.style.display = (shot === 'start' || shot === '') ? 'flex' : 'none';
  if (shot === 'start') {
    S.mode = 'title';
    S.frozen = true;
    return;
  }
  if (shot === 'play') {
    S.mode = 'orbit';
    S.frozen = true;
    S.time = (7.4 - 1) * CFG.SOL_SECONDS;
    S.sol = 7.4;
    S.ship.x = 1680; S.ship.y = 980;
    S.ship.vx = 165; S.ship.vy = 55; S.ship.angle = 0.32;
    S.ship.fuel = 62; S.ship.hull = 88; S.ship.heat = 34;
    S.credits = 340; S.samples = 12;
    for (const id of ['ilyra', 'pellin', 'orvane']) {
      const w = worldById(id);
      w.scanned = true; w.charted = true;
    }
    S.cam.x = S.ship.x; S.cam.y = S.ship.y;
    plotCourse(worldById('selmara'));
    addLog('CHARTED ORVANE — Ocean world · FAUNA · EPIC · Lantern-whale migration (Abyssal pearls). +25 cr survey fee.', 'scan');
    addLog('CHARTED PELLIN — Jungle world · FAUNA · RARE · Chorus-frog groves (Canopy spores). +25 cr survey fee.', 'scan');
    addLog('CHARTED ILYRA — Ice world · FLORA · RARE · Frostpetal colony (Cryo-bloom spores). +25 cr survey fee.', 'scan');
    addLog('GRAVITY ASSIST — Veskara flings the Kite onward. Free velocity, heat rising.', 'assist');
    updateContracts();
    return;
  }
  if (shot === 'rover') {
    S.mode = 'rover';
    S.frozen = true;
    S.time = (11.2 - 1) * CFG.SOL_SECONDS;
    S.sol = 11.2;
    S.credits = 412; S.samples = 14;
    const w = worldById('pellin');
    w.scanned = true; w.charted = true;
    const phase = terrainPhase(S.seed, w.id);
    const sites = generateRoverSites(S.seed, w.id, false);
    sites.samples[0].taken = true;
    sites.samples[1].taken = true;
    S.rover = {
      worldId: w.id, world: w, x: 640, vx: 40,
      y: terrainHeight(phase, 640), vy: 0, onGround: true,
      phase, sites, collected: 2,
    };
    S.cam.x = 640 * 0.55 + 640; S.cam.y = S.rover.y;
    addLog('PLANETFALL — rover down on PELLIN. Jungle world. Collect samples (S), mind the vents.', 'land');
    addLog('Sample secured on PELLIN — Canopy spores (+6 cr, 14/40).', 'sample');
    addLog('CHARTED PELLIN — Jungle world · FAUNA · RARE · Chorus-frog groves (Canopy spores). +25 cr survey fee.', 'scan');
    updateContracts();
    return;
  }
  if (shot === 'end') {
    S.mode = 'end';
    S.frozen = true;
    S.time = (17.6 - 1) * CFG.SOL_SECONDS;
    S.sol = 17.6;
    for (const w of S.worlds) { w.scanned = true; w.charted = true; }
    S.relics = ['Ember Idol', 'Caravan Astrolabe', 'Halcyon Core'];
    S.samples = 47;
    S.credits = 990;
    updateContracts();
    payContracts();
    S.ending = {
      kind: 'complete',
      detail: 'Chart filed at Port Gloam with 8 of 8 worlds charted.',
      charted: 8, relics: S.relics.slice(), samples: 47,
      credits: S.credits, contractBonus: 750, solsUsed: 17,
    };
    addLog('RELIC RECOVERED — the Halcyon Core of HALCYON DRIFT! +150 cr. The Guild will want this.', 'relic');
    addLog('CHART FILED — 8/8 worlds, 3/3 relics, 47 samples. The Guild stamps it GLOAMREACH COMPLETE.', 'win');
    showEnd();
    return;
  }
  /* No shot: title screen. */
  S.mode = 'title';
}

/* ---- self-test (?selftest=1) ---- */

function runSelfTest() {
  const results = [];
  function check(name, fn) {
    try {
      const ok = fn();
      results.push([name, !!ok, ok ? '' : 'returned false']);
    } catch (e) {
      results.push([name, false, String(e && e.message || e)]);
    }
  }
  const noInput = { thrust: false, left: false, right: false, brake: false, up: false };

  check('fly', () => {
    const saved = S; S = newGame(1); S.mode = 'orbit';
    const x0 = S.ship.x, f0 = S.ship.fuel;
    S.ship.angle = 0;
    updateGame(2, { thrust: true, left: false, right: false, brake: false, up: false });
    const ok = S.ship.x > x0 + 10 && S.ship.fuel < f0;
    S = saved; return ok;
  });

  check('scan', () => {
    const saved = S; S = newGame(1); S.mode = 'orbit';
    const w = worldById('ilyra');
    S.ship.x = w.x + w.r + 60; S.ship.y = w.y;
    const ok = tryScan() && w.charted && chartedCount() === 1;
    S = saved; return ok;
  });

  check('dock-harvest', () => {
    const saved = S; S = newGame(1); S.mode = 'orbit';
    S.credits = 500; S.ship.fuel = 20;
    S.ship.x = PORT_GLOAM.x + 60; S.ship.y = PORT_GLOAM.y;
    const docked = tryDock();
    const refuelled = docked && refuelAtDepot();
    const ok = docked && refuelled && S.ship.fuel >= S.ship.maxFuel - 0.5 && S.docked;
    S = saved; return ok;
  });

  check('rover-land-sample', () => {
    const saved = S; S = newGame(1); S.mode = 'orbit';
    const w = worldById('pellin');
    S.ship.x = w.x + w.r + 40; S.ship.y = w.y;
    const landed = tryLand();
    let sampled = false;
    if (landed && S.rover) {
      const node = S.rover.sites.samples[0];
      S.rover.x = node.x;
      sampled = collectSample();
    }
    const ok = landed && S.mode === 'rover' && sampled && S.samples === 1;
    S = saved; return ok;
  });

  check('scoop-refuel', () => {
    const saved = S; S = newGame(1); S.mode = 'orbit';
    const vk = veskara();
    S.ship.x = vk.x + 350; S.ship.y = vk.y;
    S.ship.vx = 0; S.ship.vy = 0; S.ship.fuel = 30;
    updateGame(2, noInput);
    const ok = S.ship.fuel > 30 && S.ship.heat > 0 && S.scooping;
    S = saved; return ok;
  });

  check('complete-mission', () => {
    const saved = S; S = newGame(1); S.mode = 'orbit';
    S.credits = 1000;
    for (const id of ['ilyra', 'durnholt', 'selmara', 'orvane', 'pellin', 'cindral']) {
      const w = worldById(id);
      S.ship.x = w.x + w.r + 60; S.ship.y = w.y;
      tryScan();
    }
    S.ship.x = PORT_GLOAM.x + 60; S.ship.y = PORT_GLOAM.y;
    tryDock();
    fileChartAtDepot();
    const ok = S.mode === 'end' && S.ending && S.ending.kind === 'complete' && S.ending.charted === 6;
    S = saved; return ok;
  });

  check('clock-expiry', () => {
    const saved = S; S = newGame(1); S.mode = 'orbit';
    S.time = CFG.MISSION_SOLS * CFG.SOL_SECONDS - 0.05;
    updateGame(0.2, noInput);
    const ok = S.mode === 'failed' && S.ending && S.ending.kind === 'clock';
    S = saved; return ok;
  });

  const passed = results.filter((r) => r[1]).length;
  const failed = results.filter((r) => !r[1]).map((r) => r[0] + (r[2] ? ' (' + r[2] + ')' : ''));
  const text = failed.length === 0
    ? 'SELFTEST PASS ' + passed + '/' + results.length
    : 'SELFTEST FAIL: ' + failed.join(', ');
  document.title = text;
  const el = $('selftest');
  if (el) el.textContent = text;
  return text;
}

/* ---- boot ---- */

function boot() {
  canvas = $('game');
  const c = canvas.getContext('2d');
  S = newGame(SEED);
  if (SELFTEST) {
    runSelfTest();
    /* The self-test's throwaway states may have opened overlays; reset them. */
    hideDepot();
    const eo = $('endOverlay');
    if (eo) eo.style.display = 'none';
  }
  /* Fresh display state after the self-test's throwaway states. */
  S = newGame(SEED);
  setupShot(SHOT);
  initInput(canvas);

  const beginBtn = $('beginBtn');
  if (beginBtn) beginBtn.addEventListener('click', () => { beginGame(); });
  const refuelBtn = $('refuelBtn');
  if (refuelBtn) refuelBtn.addEventListener('click', () => { if (refuelAtDepot()) showDepot(); });
  for (const def of REFIT_DEFS) {
    const b = $('refit-' + def.id);
    if (b) b.addEventListener('click', () => { if (buyRefit(def.id)) showDepot(); });
  }
  const fileBtn = $('fileChartBtn');
  if (fileBtn) fileBtn.addEventListener('click', () => { fileChartAtDepot(); });
  const undockBtn = $('undockBtn');
  if (undockBtn) undockBtn.addEventListener('click', () => { undock(); });
  const againBtn = $('playAgainBtn');
  if (againBtn) againBtn.addEventListener('click', () => { location.search = '?seed=' + SEED; });

  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!S.frozen) S.animT += dt * 0.2; /* keep twinkle alive even when paused */
    if ((S.mode === 'orbit' || S.mode === 'rover') && !S.paused && !S.frozen) {
      updateGame(dt, readInput());
    }
    draw(c);
    updateHud();
    /* Show the end overlay the moment a live game ends. */
    if ((S.mode === 'end' || S.mode === 'failed') && S.ending) {
      const ov = $('endOverlay');
      if (ov && ov.style.display !== 'flex') showEnd();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
