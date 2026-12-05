'use strict';
/* GLOAMREACH — render.js
   Canvas drawing: starfield, banded ringed Veskara, worlds, the Ember Kite,
   rover surface, effects, minimap. One palette, one frame. */

const VW = 1280, VH = 800;
let ctx = null;

function w2s(x, y) {
  return {
    x: (x - S.cam.x) * S.cam.zoom + VW / 2,
    y: (y - S.cam.y) * S.cam.zoom + VH / 2,
  };
}

function draw(c) {
  ctx = c;
  if (!S) return;
  if (S.mode === 'rover' && S.rover) drawRover();
  else drawOrbit();
  if (S.mode === 'orbit' || S.mode === 'rover') drawMinimap();
  drawHeatVignette();
}

function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#0A1024');
  g.addColorStop(0.6, '#0B1230');
  g.addColorStop(1, '#060A1A');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
  /* Nebulae, slow parallax against the camera. */
  for (const n of S.nebulae) {
    const px = (((n.x - S.cam.x * 0.08) % (VW + 500)) + VW + 500) % (VW + 500) - 250;
    const py = (((n.y - S.cam.y * 0.08) % (VH + 400)) + VH + 400) % (VH + 400) - 200;
    const rg = ctx.createRadialGradient(px, py, 0, px, py, n.r);
    rg.addColorStop(0, n.c);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px - n.r, py - n.r, n.r * 2, n.r * 2);
  }
}

function drawOrbit() {
  drawBackground();
  /* Stars in world space, gentle twinkle. */
  for (const st of S.stars) {
    const p = w2s(st.x, st.y);
    if (p.x < -4 || p.x > VW + 4 || p.y < -4 || p.y > VH + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(S.animT * 1.4 + st.tw);
    ctx.globalAlpha = tw;
    ctx.fillStyle = st.c;
    ctx.beginPath();
    ctx.arc(p.x, p.y, st.r, 0, 6.283);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawVeskara();
  drawStation();

  /* Course plot line under the worlds. */
  if (S.plot) {
    const w = worldById(S.plot.targetId);
    if (w) {
      const a = w2s(S.ship.x, S.ship.y), b = w2s(w.x, w.y);
      ctx.save();
      ctx.strokeStyle = S.plot.slingshot ? PALETTE.teal : PALETTE.gold;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 7]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = S.plot.slingshot ? PALETTE.teal : PALETTE.gold;
      ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
      const lx = Math.max(10, Math.min(VW - 260, (a.x + b.x) / 2 + 10));
      const ly = Math.max(70, Math.min(VH - 30, (a.y + b.y) / 2 - 10));
      const label = 'ETA ' + fmtTime(S.plot.eta) + ' · FUEL ~' + S.plot.fuel +
        (S.plot.slingshot ? ' · SLINGSHOT' : '');
      ctx.fillStyle = 'rgba(6,10,26,0.85)';
      ctx.fillRect(lx - 6, ly - 14, ctx.measureText(label).width + 12, 20);
      ctx.fillStyle = S.plot.slingshot ? PALETTE.teal : PALETTE.gold;
      ctx.fillText(label, lx, ly);
      ctx.restore();
    }
  }

  for (const w of S.worlds) {
    if (w.id !== 'veskara') drawWorld(w);
  }
  drawShip();
}

function drawVeskara() {
  const vk = veskara();
  const p = w2s(vk.x, vk.y);
  const r = vk.r * S.cam.zoom;
  if (p.x < -r * 2 || p.x > VW + r * 2 || p.y < -r * 2 || p.y > VH + r * 2) return;

  /* Atmosphere glow. */
  const glow = ctx.createRadialGradient(p.x, p.y, r * 0.7, p.x, p.y, r * 1.7);
  glow.addColorStop(0, 'rgba(228,87,46,0.20)');
  glow.addColorStop(0.6, 'rgba(217,164,65,0.10)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - r * 1.8, p.y - r * 1.8, r * 3.6, r * 3.6);

  /* Rings behind the globe. */
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = 'rgba(242,232,201,0.55)';
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.85, r * 0.42, 0, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = 'rgba(217,164,65,0.4)';
  ctx.lineWidth = Math.max(1.5, r * 0.03);
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.55, r * 0.35, 0, 0, 6.283); ctx.stroke();
  ctx.restore();

  /* Banded globe. */
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.clip();
  ctx.fillStyle = vk.band1; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  const bands = [vk.band2, vk.band3, vk.band4, vk.band2, vk.band3, vk.band1, vk.band4];
  for (let i = 0; i < bands.length; i++) {
    ctx.fillStyle = bands[i];
    const by = p.y - r + (i * r * 2) / bands.length;
    const bh = (r * 2) / bands.length;
    ctx.fillRect(p.x - r, by, r * 2, bh * 0.72);
    /* Wavy band edges. */
    ctx.beginPath();
    for (let x = -r; x <= r; x += 12) {
      const yy = by + bh * 0.72 + Math.sin(x * 0.05 + i * 2.1 + S.animT * 0.1) * 3;
      if (x === -r) ctx.moveTo(p.x + x, yy); else ctx.lineTo(p.x + x, yy);
    }
    ctx.strokeStyle = 'rgba(10,16,36,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  /* The Ember Eye — a great storm. */
  ctx.fillStyle = 'rgba(228,87,46,0.85)';
  ctx.beginPath(); ctx.ellipse(p.x + r * 0.34, p.y + r * 0.22, r * 0.22, r * 0.11, 0.2, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(242,232,201,0.7)';
  ctx.beginPath(); ctx.ellipse(p.x + r * 0.34, p.y + r * 0.22, r * 0.13, r * 0.06, 0.2, 0, 6.283); ctx.fill();
  /* Night shading. */
  const sh = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
  sh.addColorStop(0, 'rgba(255,240,200,0.20)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(4,6,16,0.55)');
  ctx.fillStyle = sh;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.restore();

  /* Rings in front (lower arc). */
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = 'rgba(242,232,201,0.7)';
  ctx.lineWidth = Math.max(2, r * 0.05);
  ctx.beginPath(); ctx.ellipse(0, 0, r * 1.85, r * 0.42, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  ctx.restore();

  /* Scoop zone ring + label. */
  ctx.save();
  ctx.strokeStyle = S.scooping ? 'rgba(228,87,46,0.9)' : 'rgba(46,196,182,0.35)';
  ctx.setLineDash([6, 8]);
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, CFG.VESKARA_ATMO * S.cam.zoom, 0, 6.283); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VESKARA — THE EMBER TIDE', p.x, p.y - r - 14);
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillStyle = S.scooping ? PALETTE.emberSoft : PALETTE.teal;
  ctx.fillText(S.scooping ? 'SKIMMING — FUEL RISING · HEAT RISING' : 'SKIM THE DASHED RING TO REFUEL', p.x, p.y + r + 20);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawWorld(w) {
  const p = w2s(w.x, w.y);
  const r = Math.max(4, w.r * S.cam.zoom);
  if (p.x < -r - 80 || p.x > VW + r + 80 || p.y < -r - 80 || p.y > VH + r + 80) return;

  /* Halo for selected / plot target. */
  if (S.selected === w.id) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 9, 0, 6.283); ctx.stroke();
  }
  /* Scan-range ring for the nearest world. */
  if (S.mode === 'orbit' && nearestWorld(S.ship.x, S.ship.y, scanRange() + 400) === w) {
    ctx.strokeStyle = 'rgba(46,196,182,0.28)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 16, 0, 6.283); ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.283); ctx.clip();
  ctx.fillStyle = w.color;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  /* Type dressing. */
  if (w.id === 'ilyra' || w.id === 'cindral') {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(p.x - r + (i * r * 2) / 5 + 6, p.y - r * 0.4 + (i % 2) * r * 0.5, r * 0.28, r * 0.12, 0.4, 0, 6.283);
      ctx.fill();
    }
  } else if (w.id === 'durnholt') {
    ctx.fillStyle = 'rgba(255,120,40,0.85)';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(p.x - r * 0.5 + i * r * 0.35, p.y + r * 0.3 - (i % 2) * r * 0.4, Math.max(1.5, r * 0.1), 0, 6.283);
      ctx.fill();
    }
  } else if (w.id === 'orvane') {
    ctx.strokeStyle = 'rgba(242,232,201,0.5)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(p.x, p.y - r * 0.5 + i * r * 0.5, r * (0.5 + i * 0.2), 0.4, 2.4);
      ctx.stroke();
    }
  } else if (w.id === 'pellin') {
    ctx.fillStyle = 'rgba(20,60,25,0.55)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(p.x - r + ((i * 37) % 100) / 100 * r * 2, p.y - r + ((i * 53) % 100) / 100 * r * 2, r * 0.22, 0, 6.283);
      ctx.fill();
    }
  } else if (w.id === 'halcyon') {
    ctx.strokeStyle = 'rgba(242,232,201,0.8)';
    ctx.lineWidth = Math.max(1, r * 0.07);
    ctx.beginPath(); ctx.moveTo(p.x - r * 0.7, p.y + r * 0.4); ctx.lineTo(p.x + r * 0.2, p.y - r * 0.5); ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(p.x + r * 0.3, p.y - r * 0.1, Math.max(1.5, r * 0.09), 0, 6.283); ctx.fill();
  } else if (w.id === 'selmara') {
    ctx.strokeStyle = 'rgba(120,80,30,0.6)';
    ctx.lineWidth = Math.max(1, r * 0.06);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y - r * 0.3 + i * r * 0.35);
      ctx.quadraticCurveTo(p.x, p.y - r * 0.55 + i * r * 0.35, p.x + r, p.y - r * 0.3 + i * r * 0.35);
      ctx.stroke();
    }
  }
  /* Night shading. */
  const sh = ctx.createLinearGradient(p.x - r, p.y - r, p.x + r, p.y + r);
  sh.addColorStop(0, 'rgba(255,240,200,0.18)');
  sh.addColorStop(0.55, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(4,6,16,0.5)');
  ctx.fillStyle = sh;
  ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  ctx.restore();

  /* Label. */
  ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = w.charted ? PALETTE.cream : PALETTE.muted;
  ctx.fillText(w.name, p.x, p.y - r - 8);
  ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
  if (w.charted) {
    ctx.fillStyle = PALETTE.teal;
    ctx.fillText('✓ ' + w.rarity, p.x, p.y + r + 15);
  } else {
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('UNCHARTED — scan in range', p.x, p.y + r + 15);
  }
  if (w.relic && !w.relicTaken) {
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('◆ RELIC SIGNAL', p.x, p.y + r + 29);
  }
  ctx.textAlign = 'left';
}

function drawStation() {
  const p = w2s(PORT_GLOAM.x, PORT_GLOAM.y);
  const r = Math.max(6, PORT_GLOAM.r * S.cam.zoom);
  if (p.x < -r - 10 || p.x > VW + r + 10 || p.y < -r - 10 || p.y > VH + r + 10) return;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(S.animT * 0.15);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -r); ctx.lineTo(r * 0.7, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.7, 0); ctx.closePath();
  ctx.stroke();
  ctx.rotate(-S.animT * 0.15);
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath(); ctx.arc(0, 0, Math.max(2, r * 0.22), 0, 6.283); ctx.fill();
  ctx.restore();
  /* Labels only when they fit on screen. */
  if (p.x > 70 && p.x < VW - 70 && p.y > 34 && p.y < VH - 34) {
    ctx.font = 'bold 12px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('PORT GLOAM', p.x, p.y - r - 10);
    ctx.font = '10px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillStyle = PALETTE.teal;
    ctx.fillText('DEPOT · DOCK WITH E', p.x, p.y + r + 16);
    ctx.textAlign = 'left';
  }
}

function drawShip() {
  const sh = S.ship;
  const p = w2s(sh.x, sh.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(sh.angle);
  /* Engine flame. */
  if (sh.flame) {
    const fl = 14 + Math.sin(S.animT * 40) * 5;
    ctx.fillStyle = 'rgba(228,87,46,0.9)';
    ctx.beginPath();
    ctx.moveTo(-11, -4); ctx.lineTo(-11 - fl, 0); ctx.lineTo(-11, 4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(242,232,201,0.9)';
    ctx.beginPath();
    ctx.moveTo(-11, -2); ctx.lineTo(-11 - fl * 0.55, 0); ctx.lineTo(-11, 2); ctx.closePath();
    ctx.fill();
  }
  /* Hull: the Ember Kite dart. */
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-10, -8); ctx.lineTo(-5, 0); ctx.lineTo(-10, 8); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-5, -3.5); ctx.lineTo(-5, 3.5); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath(); ctx.arc(4, 0, 2.4, 0, 6.283); ctx.fill();
  ctx.restore();

  /* Velocity tick. */
  const sp = Math.hypot(sh.vx, sh.vy);
  if (sp > 30) {
    ctx.strokeStyle = 'rgba(46,196,182,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + (sh.vx / sp) * 26, p.y + (sh.vy / sp) * 26);
    ctx.stroke();
  }
  /* Scoop streaks. */
  if (S.scooping) {
    ctx.strokeStyle = 'rgba(228,87,46,0.8)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) {
      const a = S.animT * 3 + i * 1.26;
      const rr = 18 + ((i * 7 + S.animT * 30) % 26);
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr);
      ctx.lineTo(p.x + Math.cos(a) * (rr + 10), p.y + Math.sin(a) * (rr + 10));
      ctx.stroke();
    }
  }
}

/* ---- rover surface ---- */

function drawRover() {
  const r = S.rover;
  const w = r.world;
  const sky = ctx.createLinearGradient(0, 0, 0, VH);
  sky.addColorStop(0, '#0A1024');
  sky.addColorStop(0.55, w.landColor);
  sky.addColorStop(1, '#060A1A');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VW, VH);

  /* Stars + big sky body. */
  for (const st of S.stars.slice(0, 90)) {
    const sx = (st.x * 0.31 + S.animT * 2) % VW;
    const sy = (st.y * 0.29) % 320;
    ctx.globalAlpha = 0.5 + 0.4 * Math.sin(S.animT + st.tw);
    ctx.fillStyle = st.c;
    ctx.fillRect(sx, sy, st.r, st.r);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = w.color;
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(VW - 180, 170, 54, 0, 6.283); ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath(); ctx.arc(VW - 180, 170, 78, 0, 6.283); ctx.fill();
  ctx.globalAlpha = 1;

  /* Far dunes (parallax). */
  ctx.fillStyle = 'rgba(10,16,36,0.55)';
  ctx.beginPath();
  ctx.moveTo(0, VH);
  for (let x = 0; x <= VW; x += 20) {
    ctx.lineTo(x, 470 + Math.sin((x + r.x * 0.2) * 0.006) * 26);
  }
  ctx.lineTo(VW, VH); ctx.closePath(); ctx.fill();

  /* Terrain. */
  const camX = r.x - VW / 2;
  ctx.beginPath();
  ctx.moveTo(0, VH);
  for (let sx = 0; sx <= VW; sx += 8) {
    ctx.lineTo(sx, terrainHeight(r.phase, camX + sx) - 40);
  }
  ctx.lineTo(VW, VH); ctx.closePath();
  ctx.fillStyle = w.landColor;
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let sx = 0; sx <= VW; sx += 8) {
    const y = terrainHeight(r.phase, camX + sx) - 40;
    if (sx === 0) ctx.moveTo(sx, y); else ctx.lineTo(sx, y);
  }
  ctx.stroke();

  /* Vents. */
  for (const v of r.sites.vents) {
    const vx = v.x - camX;
    if (vx < -80 || vx > VW + 80) continue;
    const vy = terrainHeight(r.phase, v.x) - 40;
    const glow = 0.5 + 0.5 * Math.sin(S.animT * 5 + v.x);
    ctx.fillStyle = 'rgba(228,87,46,' + (0.35 + glow * 0.4) + ')';
    ctx.beginPath(); ctx.ellipse(vx, vy - 6, v.w / 2, 10 + glow * 8, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = PALETTE.ember;
    ctx.fillRect(vx - v.w / 2, vy - 4, v.w, 5);
  }

  /* Sample nodes + relic. */
  for (const n of r.sites.samples) {
    const nx = n.x - camX;
    if (nx < -40 || nx > VW + 40) continue;
    const ny = terrainHeight(r.phase, n.x) - 40 - 14 - Math.sin(S.animT * 2 + n.x) * 3;
    if (n.taken) {
      ctx.strokeStyle = 'rgba(139,147,184,0.5)';
      ctx.beginPath(); ctx.arc(nx, ny, 5, 0, 6.283); ctx.stroke();
      continue;
    }
    const isRelic = n.kind === 'relic';
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = isRelic ? PALETTE.gold : PALETTE.teal;
    const s = isRelic ? 11 : 8;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.strokeStyle = 'rgba(242,232,201,0.8)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-s / 2 - 4, -s / 2 - 4, s + 8, s + 8);
    ctx.restore();
    ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = isRelic ? PALETTE.gold : PALETTE.teal;
    ctx.fillText(isRelic ? '◆ ' + w.relic : 'SAMPLE', nx, ny - 20);
    ctx.textAlign = 'left';
  }

  /* Rover vehicle. */
  const rx = VW / 2;
  const ry = r.y - 40;
  ctx.save();
  ctx.translate(rx, ry);
  const slope = (terrainHeight(r.phase, r.x + 14) - terrainHeight(r.phase, r.x - 14)) / 28;
  ctx.rotate(Math.atan(slope) * 0.7);
  ctx.fillStyle = '#3A4258';
  ctx.beginPath(); ctx.arc(-13, 2, 7, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.arc(13, 2, 7, 0, 6.283); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(-22, -16, 44, 14);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(-22, -16, 44, 4);
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(6, -24, 10, 8);
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(11, -24); ctx.lineTo(11, -32); ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath(); ctx.arc(11, -33, 2.5, 0, 6.283); ctx.fill();
  ctx.restore();

  /* Rover header, below the DOM top bar, in the gap between the panels. */
  ctx.fillStyle = 'rgba(10,16,36,0.75)';
  ctx.fillRect(330, 56, 690, 42);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('ROVER — ' + w.name.toUpperCase() + ' SURFACE · ' + w.type.toUpperCase(), 342, 73);
  ctx.fillStyle = PALETTE.teal;
  ctx.font = '11px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('A/D drive · W hop · S collect · Q lift off — samples here: ' +
    r.collected + ' · vents scald the hull', 342, 89);
}

/* ---- minimap ---- */

function drawMinimap() {
  const mw = 220, mh = 148, mx = VW - mw - 14, my = VH - mh - 14;
  ctx.fillStyle = 'rgba(6,10,26,0.85)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mx, my, mw, mh);
  const sx = (x) => mx + (x / CFG.SECTOR_W) * mw;
  const sy = (y) => my + (y / CFG.SECTOR_H) * mh;
  /* Veskara. */
  ctx.fillStyle = 'rgba(217,164,65,0.85)';
  ctx.beginPath(); ctx.arc(sx(veskara().x), sy(veskara().y), 9, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(242,232,201,0.5)';
  ctx.beginPath(); ctx.ellipse(sx(veskara().x), sy(veskara().y), 14, 4, -0.3, 0, 6.283); ctx.stroke();
  /* Port Gloam. */
  ctx.fillStyle = PALETTE.gold;
  ctx.fillRect(sx(PORT_GLOAM.x) - 3, sy(PORT_GLOAM.y) - 3, 6, 6);
  /* Worlds. */
  for (const w of S.worlds) {
    if (w.id === 'veskara') continue;
    ctx.fillStyle = w.charted ? w.color : '#5A6284';
    ctx.beginPath(); ctx.arc(sx(w.x), sy(w.y), w.charted ? 4 : 3, 0, 6.283); ctx.fill();
    if (w.relic && !w.relicTaken) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = '9px ui-monospace, monospace';
      ctx.fillText('◆', sx(w.x) + 5, sy(w.y) + 3);
    }
  }
  /* Plot line + ship. */
  if (S.plot) {
    const w = worldById(S.plot.targetId);
    if (w) {
      ctx.strokeStyle = 'rgba(217,164,65,0.8)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx(S.ship.x), sy(S.ship.y));
      ctx.lineTo(sx(w.x), sy(w.y));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  const spx = sx(S.ship.x), spy = sy(S.ship.y);
  ctx.fillStyle = PALETTE.cream;
  ctx.save();
  ctx.translate(spx, spy);
  ctx.rotate(S.ship.angle);
  ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -4); ctx.lineTo(-5, 4); ctx.closePath(); ctx.fill();
  ctx.restore();
  /* Viewport box. */
  ctx.strokeStyle = 'rgba(46,196,182,0.5)';
  ctx.strokeRect(sx(S.cam.x - VW / 2 / S.cam.zoom), sy(S.cam.y - VH / 2 / S.cam.zoom),
    (VW / S.cam.zoom / CFG.SECTOR_W) * mw, (VH / S.cam.zoom / CFG.SECTOR_H) * mh);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = 'bold 10px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('SECTOR CHART', mx + 6, my + 13);
}

function drawHeatVignette() {
  if (!S || S.ship.heat < 55 || S.mode === 'rover') return;
  const a = Math.min(0.45, (S.ship.heat - 55) / 100);
  const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VH * 0.75);
  g.addColorStop(0, 'rgba(228,87,46,0)');
  g.addColorStop(1, 'rgba(228,87,46,' + a + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VW, VH);
}
