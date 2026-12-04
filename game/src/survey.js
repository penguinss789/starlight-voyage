// The survey rules: scanning planets, collecting finds, docking to refuel,
// the mission clock, and what ends a run. Pure logic — no drawing, no input,
// no DOM — so the same rules run in the browser and in headless tests.

import { COLLECT_RANGE, MISSION_SECONDS, SCAN, SCORE, STATION, WRECK } from './config.js';
import { buildStarMap, visibleSites } from './starmap.js';
import { bounceOff, createShip, distanceTo, stepShip } from './ship.js';

export const EVENT_SCAN = 1;
export const EVENT_COLLECT = 2;
export const EVENT_WRECK = 4;
export const EVENT_STRANDED = 8;
export const EVENT_COMPLETE = 16;

/** A log line, stamped with the mission clock. */
function logLine(state, text) {
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  const stamp = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  state.log.push({ at: stamp, text });
  if (state.log.length > 60) state.log.shift();
}

/** The resource a find pays into, written the way the log and HUD show it. */
function resourceWords(find) {
  if (find.kind === 'ore') return `+${find.amount} ORE`;
  if (find.kind === 'data') return `+${find.amount} DATA`;
  if (find.kind === 'fuel') return `+${find.amount} FUEL`;
  return `+${find.amount} RELIC`;
}

/** A fresh run: a new map, a fresh ship, empty holds, a full clock. */
export function createWorld(random) {
  const state = {
    map: buildStarMap(random),
    ship: createShip(),
    ore: 0,
    data: 0,
    relics: 0,
    surveyPoints: 0,
    score: 0,
    timeLeft: MISSION_SECONDS,
    elapsed: 0,
    log: [],
    scanTarget: null,
    scanProgress: 0,
    discoveries: 0,
    collected: 0,
    docked: false,
    over: false,
    overKind: null,
    endBonuses: { fuel: 0, fullSurvey: 0 },
  };
  logLine(state, 'Launched from HELIOS GATE. Survey the system.');
  return { state, random };
}

/** Start a fresh run in the same world object (a new map from a new stream). */
export function resetWorld(world, random) {
  const fresh = createWorld(random);
  world.state = fresh.state;
  world.random = random;
}

/** The nearest site the ship could scan right now, or null. */
export function scannableSite(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of visibleSites(state.map)) {
    if (site.scanned || site.collected) continue;
    const distance = distanceTo(state.ship, site.x, site.y) - site.radius;
    if (distance <= SCAN.range && distance < bestDistance) {
      best = site;
      bestDistance = distance;
    }
  }
  return best;
}

/** The nearest scanned site the ship could collect by flying closer, or null. */
export function collectableSite(state) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of visibleSites(state.map)) {
    if (!site.scanned || site.collected) continue;
    const distance = distanceTo(state.ship, site.x, site.y) - site.radius;
    if (distance < bestDistance) {
      best = site;
      bestDistance = distance;
    }
  }
  return best;
}

/** True when every site on the map has been collected. */
export function allCollected(state) {
  const sites = visibleSites(state.map);
  return sites.length > 0 && sites.every((site) => site.collected);
}

/** The end-of-mission breakdown the end screen shows. */
export function scoreBreakdown(state) {
  return {
    survey: state.surveyPoints,
    fuel: state.endBonuses.fuel,
    fullSurvey: state.endBonuses.fullSurvey,
    total: state.score,
  };
}

/** Apply a collected find to the holds and the score. */
function applyFind(state, site) {
  const find = site.find;
  if (find.kind === 'ore') state.ore += find.amount;
  else if (find.kind === 'data') state.data += find.amount;
  else if (find.kind === 'fuel') state.ship.fuel = Math.min(100, state.ship.fuel + find.amount);
  else state.relics += find.amount;
  state.surveyPoints += find.points;
  state.score = state.surveyPoints;
}

/**
 * Advance the run one fixed step. `control` is { steer, thrust, brake, scan }.
 * In attract mode the ship just flies and nothing is scored, timed or lost.
 * Returns a bitmask of EVENT_* for what happened this step.
 */
export function stepWorld(world, dt, control, attract) {
  const state = world.state;
  if (state.over) return 0;
  let events = 0;

  stepShip(state.ship, control.steer, control.thrust, control.brake, dt);
  for (const site of visibleSites(state.map)) bounceOff(state.ship, site.x, site.y, site.radius);
  bounceOff(state.ship, state.map.station.x, state.map.station.y, state.map.station.radius);
  if (attract) {
    // Attract mode flies forever: the title screen's ship never runs dry.
    state.ship.fuel = 100;
    return events;
  }

  state.elapsed += dt;
  state.timeLeft = Math.max(0, state.timeLeft - dt);

  const stationDistance = distanceTo(state.ship, state.map.station.x, state.map.station.y);
  state.docked = stationDistance <= STATION.dockRadius;
  if (state.docked) {
    state.ship.fuel = Math.min(100, state.ship.fuel + STATION.refuelRate * dt);
  }

  // Scanning: start one on request, answer it when the channel finishes, drop
  // it if the ship drifts out of range mid-scan.
  if (state.scanTarget) {
    const target = state.scanTarget;
    const distance = distanceTo(state.ship, target.x, target.y) - target.radius;
    if (distance > SCAN.range || target.collected) {
      state.scanTarget = null;
      state.scanProgress = 0;
    } else {
      state.scanProgress += dt / SCAN.channelSeconds;
      if (state.scanProgress >= 1) {
        target.scanned = true;
        state.scanTarget = null;
        state.scanProgress = 0;
        state.discoveries += 1;
        state.surveyPoints += SCAN.points;
        state.score = state.surveyPoints;
        logLine(state, `Scanned ${target.name} — ${target.find.label} (${resourceWords(target.find)})`);
        events |= EVENT_SCAN;
        if (state.discoveries === WRECK.revealAfter && state.map.wreck.hidden) {
          state.map.wreck.hidden = false;
          logLine(state, 'Distress signal triangulated — WRECK OF THE KESTREL located!');
          events |= EVENT_WRECK;
        }
      }
    }
  } else if (control.scan) {
    const target = scannableSite(state);
    if (target) {
      state.scanTarget = target;
      state.scanProgress = 0;
    }
  }

  // Collecting: fly a scanned site close and its find comes aboard.
  for (const site of visibleSites(state.map)) {
    if (!site.scanned || site.collected) continue;
    const distance = distanceTo(state.ship, site.x, site.y) - site.radius;
    if (distance <= COLLECT_RANGE) {
      site.collected = true;
      state.collected += 1;
      applyFind(state, site);
      logLine(state, `Collected ${site.find.label} at ${site.name} — ${resourceWords(site.find)}, +${site.find.points} pts`);
      events |= EVENT_COLLECT;
    }
  }

  // Stranded: out of fuel and nowhere to refuel.
  if (state.ship.fuel <= 0 && !state.docked) {
    state.over = true;
    state.overKind = 'stranded';
    logLine(state, 'Fuel exhausted — the Wayfarer drifts, stranded.');
    return events | EVENT_STRANDED;
  }

  // The survey window closes: tally the bonuses and end the mission.
  if (state.timeLeft <= 0) {
    state.over = true;
    state.overKind = 'complete';
    state.endBonuses.fuel = Math.floor(state.ship.fuel / 2);
    state.endBonuses.fullSurvey = allCollected(state) ? SCORE.fullSurvey : 0;
    state.score = state.surveyPoints + state.endBonuses.fuel + state.endBonuses.fullSurvey;
    logLine(state, `Survey window closed — mission complete. Score ${state.score}.`);
    return events | EVENT_COMPLETE;
  }

  return events;
}
