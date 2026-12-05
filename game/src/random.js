'use strict';
/* GLOAMREACH — random.js
   Seeded RNG (mulberry32) and deterministic sector generation.
   `?seed=N` fixes the whole sector: starfield, nebulae, world jitter,
   rover terrain and sample placement. Default seed is 1. */

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seed) {
  const f = mulberry32(seed >>> 0);
  return {
    next: f,
    range: (a, b) => a + f() * (b - a),
    int: (a, b) => Math.floor(a + f() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(f() * arr.length)],
  };
}

/* Starfield in sector coordinates (drawn in world space). */
function generateStars(seed, count, w, h) {
  const rng = makeRng(seed * 7919 + 13);
  const colors = ['#F2E8C9', '#D9A441', '#2EC4B6', '#FFFFFF', '#C9CFE8'];
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng.range(0, w), y: rng.range(0, h),
      r: rng.range(0.5, 1.9), tw: rng.range(0, 6.283),
      c: rng.pick(colors),
    });
  }
  return stars;
}

/* Soft nebula blobs, drawn in screen space with parallax. */
function generateNebulae(seed, count) {
  const rng = makeRng(seed * 104729 + 77);
  const colors = ['rgba(46,196,182,0.10)', 'rgba(217,164,65,0.09)', 'rgba(228,87,46,0.08)', 'rgba(120,90,200,0.08)'];
  const nebulae = [];
  for (let i = 0; i < count; i++) {
    nebulae.push({
      x: rng.range(0, 1280), y: rng.range(0, 800),
      r: rng.range(180, 420), c: rng.pick(colors),
    });
  }
  return nebulae;
}

/* Slight deterministic jitter for world positions, so seeds differ. */
function jitterWorlds(seed, defs) {
  const rng = makeRng(seed * 31 + 5);
  return defs.map((d) => {
    const copy = Object.assign({}, d);
    if (d.id !== 'veskara') {
      copy.x = d.x + rng.range(-46, 46);
      copy.y = d.y + rng.range(-46, 46);
    }
    return copy;
  });
}

/* Rover terrain: sum of two sines, phase fixed per world + seed. */
function terrainPhase(seed, worldId) {
  let h = 7;
  for (let i = 0; i < worldId.length; i++) h = (h * 31 + worldId.charCodeAt(i)) >>> 0;
  const rng = makeRng((seed * 131 + h) >>> 0);
  return {
    base: 560,
    a1: rng.range(26, 64), f1: rng.range(0.0035, 0.008), p1: rng.range(0, 6.283),
    a2: rng.range(10, 30), f2: rng.range(0.012, 0.026), p2: rng.range(0, 6.283),
    craterX: rng.range(500, 2600),
  };
}

function terrainHeight(ph, x) {
  let y = ph.base + Math.sin(x * ph.f1 + ph.p1) * ph.a1 + Math.sin(x * ph.f2 + ph.p2) * ph.a2;
  /* One broad crater dip. */
  const dc = (x - ph.craterX) / 170;
  if (dc > -1 && dc < 1) y += (1 - dc * dc) * 46;
  return y;
}

/* Rover sample nodes + hazard vents for one world, deterministic. */
function generateRoverSites(seed, worldId, hasRelic) {
  let h = 11;
  for (let i = 0; i < worldId.length; i++) h = (h * 37 + worldId.charCodeAt(i)) >>> 0;
  const rng = makeRng((seed * 977 + h) >>> 0);
  const samples = [];
  const used = [];
  for (let i = 0; i < CFG.ROVER_SAMPLES_PER_WORLD; i++) {
    let x = rng.range(220, 2900);
    let tries = 0;
    while (used.some((u) => Math.abs(u - x) < 220) && tries < 20) { x = rng.range(220, 2900); tries++; }
    used.push(x);
    samples.push({ x, taken: false, kind: 'sample' });
  }
  if (hasRelic) {
    let x = rng.range(600, 2600);
    while (used.some((u) => Math.abs(u - x) < 260)) x = rng.range(600, 2600);
    samples.push({ x, taken: false, kind: 'relic' });
  }
  const vents = [];
  for (let i = 0; i < 3; i++) vents.push({ x: rng.range(300, 2800), w: rng.range(30, 60) });
  return { samples, vents };
}
