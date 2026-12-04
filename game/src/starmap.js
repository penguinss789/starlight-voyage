// The star map: planets, the home station, the background stars and nebulae,
// and the hidden wreck site. Everything is placed from the seeded stream at
// build time, so the same seed always builds the same map.

import { FIELD, FINDS, PLANET_COLOURS, PLANET_NAMES, STATION, WRECK } from './config.js';
import { integer, range, shuffle } from './random.js';

/** How far apart two planets must sit, centre to centre. */
const MIN_PLANET_GAP = 165;
/** How far a planet must sit from the station. */
const MIN_STATION_GAP = 270;
/** The band of the map planets live in (right of the station). */
const PLANET_BAND = { x0: 400, x1: 1210, y0: 120, y1: 630 };
/** Background stars and nebula blobs. */
const STAR_COUNT = 170;
const NEBULA_COUNT = 3;

/** True when (x, y) is clear of every planet already placed and the station. */
function clearOf(x, y, planets) {
  const dx = x - STATION.x;
  const dy = y - STATION.y;
  if (dx * dx + dy * dy < MIN_STATION_GAP * MIN_STATION_GAP) return false;
  for (let i = 0; i < planets.length; i += 1) {
    const pdx = x - planets[i].x;
    const pdy = y - planets[i].y;
    if (pdx * pdx + pdy * pdy < MIN_PLANET_GAP * MIN_PLANET_GAP) return false;
  }
  // Keep a planet's name and status labels out from under the HUD: the
  // discovery-log panel (bottom left) and the SCAN button (bottom right).
  // y0 already keeps labels clear of the top bar.
  if (x < 580 && y > 520) return false;
  if (x > 1040 && y > 600) return false;
  return true;
}

/**
 * Build the map for a seed. Returns the station, the planets (each with its
 * find, unscanned and uncollected), the wreck site (hidden until revealed),
 * the background stars and the nebulae.
 */
export function buildStarMap(random) {
  const planets = [];
  const names = shuffle(random, PLANET_NAMES);
  const colours = shuffle(random, PLANET_COLOURS);
  const finds = shuffle(random, FINDS);
  let guard = 0;
  while (planets.length < PLANET_NAMES.length && guard < 4000) {
    guard += 1;
    const x = range(random, PLANET_BAND.x0, PLANET_BAND.x1);
    const y = range(random, PLANET_BAND.y0, PLANET_BAND.y1);
    if (!clearOf(x, y, planets)) continue;
    const index = planets.length;
    planets.push({
      id: index,
      name: names[index],
      colour: colours[index],
      x,
      y,
      radius: integer(random, 26, 44),
      ringed: random() < 0.3,
      find: finds[index],
      scanned: false,
      collected: false,
    });
  }

  const stars = [];
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: random() < 0.85 ? 1 : 2,
      phase: random() * Math.PI * 2,
      speed: 0.6 + random() * 1.8,
    });
  }

  const nebulae = [];
  for (let i = 0; i < NEBULA_COUNT; i += 1) {
    nebulae.push({
      x: range(random, 120, FIELD.width - 120),
      y: range(random, 100, FIELD.height - 100),
      radius: range(random, 180, 320),
      hue: i,
    });
  }

  // The wreck is placed like a planet — clear of the other sites, the
  // station and the HUD zones — so it never lands on top of another world.
  let wreckX = 1100;
  let wreckY = 300;
  let wreckGuard = 0;
  do {
    wreckX = range(random, 1020, 1190);
    wreckY = range(random, 130, 580);
    wreckGuard += 1;
  } while (wreckGuard < 4000 && !clearOf(wreckX, wreckY, planets));
  const wreck = {
    id: PLANET_NAMES.length,
    name: WRECK.name,
    colour: '#c9a0e8',
    x: wreckX,
    y: wreckY,
    radius: WRECK.radius,
    ringed: false,
    find: { label: WRECK.label, kind: WRECK.kind, amount: WRECK.amount, points: WRECK.points },
    scanned: false,
    collected: false,
    hidden: true,
  };

  return {
    station: { ...STATION },
    planets,
    wreck,
    stars,
    nebulae,
  };
}

/** Every site on the map worth reaching: the planets, plus the wreck once revealed. */
export function visibleSites(map) {
  return map.wreck.hidden ? map.planets : [...map.planets, map.wreck];
}
