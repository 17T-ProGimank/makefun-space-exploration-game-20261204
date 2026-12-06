// Seeded randomness for LUMENWAKE: one seed deals one Reach, and the same seed
// deals the same Reach every time. mulberry32 is small, fast, and good enough for
// placing worlds; nothing here touches Math.random, so replays stay identical.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, low, high) {
  return low + rng() * (high - low);
}

export function rangeInt(rng, low, high) {
  return Math.floor(range(rng, low, high + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function shuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// Distance from a point to a line segment, used by the course plotter to tell
// whether a plotted leg bends past the giant and earns the slingshot discount.
export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// A compass word for a bearing, so the anomaly ping reads like a navigator
// talking, not a coordinate dump.
export function compassWord(dx, dy) {
  const angle = Math.atan2(-dy, dx);
  const names = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'];
  const idx = Math.round(angle / (Math.PI / 4));
  return names[((idx % 8) + 8) % 8];
}
