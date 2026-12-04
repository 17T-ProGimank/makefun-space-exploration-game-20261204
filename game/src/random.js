// A small seeded random number generator (mulberry32) and the galaxy it lays out:
// the same seed gives the same stars, nebulae and planet jitter, which is what makes
// the screenshot scenes repeatable. Nothing here touches the DOM.

import { PLANETS, STATION, WORLD } from './config.js';

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A field of background stars: x, y, size and a twinkle phase. */
export function makeStarfield(random, count) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      size: 0.6 + random() * 1.7,
      phase: random() * Math.PI * 2,
      warm: random() < 0.25,
    });
  }
  return stars;
}

/** A few huge, soft nebula blobs that tint the background. */
export function makeNebulae(random, count) {
  const colours = ['#1b2a55', '#3a1b4d', '#123a3a', '#40204a'];
  const blobs = [];
  for (let i = 0; i < count; i += 1) {
    blobs.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      radius: 320 + random() * 420,
      color: colours[i % colours.length],
    });
  }
  return blobs;
}

/**
 * Lay out the galaxy: the station and the nine planets from the table, each jittered
 * a little from its anchor so the map feels placed, not gridded. The jitter is small
 * enough that no planet ever crowds another or leaves the world.
 */
export function generateGalaxy(seed) {
  const random = createRandom(seed);
  const planets = PLANETS.map((def) => ({
    ...def,
    x: def.at[0] + (random() - 0.5) * 70,
    y: def.at[1] + (random() - 0.5) * 70,
    surveyed: false,
    harvested: false,
    seed: random(),
  }));
  const station = { ...STATION, x: STATION.at[0], y: STATION.at[1] };
  return {
    seed,
    planets,
    station,
    stars: makeStarfield(random, 420),
    nebulae: makeNebulae(random, 5),
  };
}
