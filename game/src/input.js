'use strict';
/* GLOAMREACH — input.js
   Keyboard + mouse. Click a world to plot a course (ETA + fuel estimate,
   with a slingshot read-out when the route bends past Veskara). */

const keys = {};
let mouse = { x: 0, y: 0 };

function readInput() {
  return {
    thrust: !!(keys['KeyW'] || keys['ArrowUp']),
    left: !!(keys['KeyA'] || keys['ArrowLeft']),
    right: !!(keys['KeyD'] || keys['ArrowRight']),
    brake: !!(keys['KeyS'] || keys['ArrowDown']),
    up: !!(keys['KeyW'] || keys['ArrowUp']),
  };
}

/* Distance from point P to segment AB. */
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return dist(px, py, cx, cy);
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ':' + String(s).padStart(2, '0');
}

/* Plot a course from the ship to a world. Shows ETA + fuel, and whether
   a Veskara slingshot bends the route (cheaper fuel, heat risk). */
function plotCourse(w) {
  const sh = S.ship;
  const d = dist(sh.x, sh.y, w.x, w.y);
  const eta = d / CFG.CRUISE_SPEED;
  let slingshot = false;
  if (w.id !== 'veskara') {
    const vk = veskara();
    const bend = segDist(vk.x, vk.y, sh.x, sh.y, w.x, w.y);
    if (bend < 650) slingshot = true;
  }
  const fuel = Math.round(d * CFG.FUEL_COST_PER_UNIT * (slingshot ? CFG.SLINGSHOT_FUEL_FACTOR : 1));
  S.plot = { targetId: w.id, dist: Math.round(d), eta, fuel, slingshot };
  S.selected = w.id;
  showMessage('COURSE → ' + w.name + ' · ' + Math.round(d) + 'u · ETA ' + fmtTime(eta) +
    ' · FUEL ~' + fuel + (slingshot ? ' · SLINGSHOT −40% fuel, heat risk' : ' · direct burn'));
  Sfx.click();
}

function screenToWorld(sx, sy, canvas) {
  const rect = canvas.getBoundingClientRect();
  const cx = (sx - rect.left) * (canvas.width / rect.width);
  const cy = (sy - rect.top) * (canvas.height / rect.height);
  return {
    x: S.cam.x + (cx - canvas.width / 2) / S.cam.zoom,
    y: S.cam.y + (cy - canvas.height / 2) / S.cam.zoom,
  };
}

function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys[e.code] = true;
    Sfx.ensure();
    if (!S) return;
    if (e.code === 'KeyM') { Sfx.muted = !Sfx.muted; showMessage(Sfx.muted ? 'Sound muted' : 'Sound on'); return; }
    if (e.code === 'KeyP' && (S.mode === 'orbit' || S.mode === 'rover')) {
      S.paused = !S.paused;
      showMessage(S.paused ? 'PAUSED — press P to resume' : 'Resumed');
      return;
    }
    if (S.mode === 'title' && (e.code === 'Enter' || e.code === 'Space')) { beginGame(); return; }
    if (S.mode === 'orbit') {
      if (e.code === 'KeyE') {
        const dPort = dist(S.ship.x, S.ship.y, PORT_GLOAM.x, PORT_GLOAM.y);
        if (dPort < CFG.DOCK_RANGE) tryDock();
        else tryScan();
      }
      if (e.code === 'KeyL') tryLand();
      if (e.code === 'Escape' && S.docked) undock();
    } else if (S.mode === 'rover') {
      if (e.code === 'KeyS') collectSample();
      if (e.code === 'KeyQ' || e.code === 'Escape') liftOff();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  canvas.addEventListener('click', (e) => {
    Sfx.ensure();
    if (!S || S.mode !== 'orbit' || S.docked) return;
    const p = screenToWorld(e.clientX, e.clientY, canvas);
    /* Port Gloam first (dock hint), then worlds. */
    if (dist(p.x, p.y, PORT_GLOAM.x, PORT_GLOAM.y) < 90) {
      showMessage('PORT GLOAM — close in and press E to dock');
      return;
    }
    let best = null, bestD = Infinity;
    for (const w of S.worlds) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d < w.r + 40 && d < bestD) { best = w; bestD = d; }
    }
    if (best) plotCourse(best);
    else { S.plot = null; S.selected = null; }
  });

  canvas.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
}
