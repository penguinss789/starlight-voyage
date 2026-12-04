// The autopilot: it plays the real rules — steer, thrust, brake and scan —
// so the screenshot scenes show a genuine run, not a staged frame. The
// human player gets the same steering when they click a planet to set a
// waypoint; the autopilot just picks the target itself.

import { STATION } from './config.js';
import { scannableSite } from './survey.js';
import { visibleSites } from './starmap.js';
import { distanceTo } from './ship.js';

/** Fuel at which the autopilot breaks off to refuel. */
const REFUEL_AT = 40;
/** Fuel at which it leaves the station again. */
const LEAVE_AT = 85;

/** The smallest signed turn from `from` to `to`, in (-π, π]. */
function angleDifference(from, to) {
  let diff = to - from;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff <= -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Thrust/turn/brake that flies the ship toward (tx, ty) and arrives slow.
 * `arrive` is how close is close enough to stop trying; `cruise` caps the
 * approach speed and `brakeZone` says how early to start slowing down.
 */
export function steerToward(ship, tx, ty, arrive, cruise = 300, brakeZone = 60) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const distance = Math.hypot(dx, dy);
  const wanted = Math.atan2(dy, dx);
  const diff = angleDifference(ship.angle, wanted);
  const steer = Math.abs(diff) < 0.08 ? 0 : diff > 0 ? 1 : -1;
  const towardSpeed = ship.vx * Math.cos(wanted) + ship.vy * Math.sin(wanted);
  const wantSpeed = distance > 220 ? cruise : Math.max(45, distance * 0.85);
  const thrust = Math.abs(diff) < 0.6 && towardSpeed < wantSpeed && distance > arrive;
  const brake = distance < arrive + brakeZone && towardSpeed > 55;
  return { steer, thrust, brake, scan: false };
}

/**
 * The point to fly to for a site: the near edge of the planet, on the
 * ship's side. Flying at the centre would put the ship in orbit around the
 * rim (the bounce keeps it out) without ever touching the collect range;
 * the near edge is inside it, so arriving collects the find.
 */
export function siteApproachPoint(ship, site) {
  const dx = ship.x - site.x;
  const dy = ship.y - site.y;
  const distance = Math.hypot(dx, dy) || 1;
  const standOff = site.radius + 8;
  return {
    x: site.x + (dx / distance) * standOff,
    y: site.y + (dy / distance) * standOff,
  };
}

/** What the autopilot is flying to right now, and why. */
export function autopilotTarget(state) {
  const ship = state.ship;
  if (ship.fuel < REFUEL_AT && !state.docked) return { kind: 'station', x: state.map.station.x, y: state.map.station.y };
  let best = null;
  let bestDistance = Infinity;
  for (const site of visibleSites(state.map)) {
    if (site.collected) continue;
    const distance = distanceTo(ship, site.x, site.y);
    if (distance < bestDistance) {
      best = site;
      bestDistance = distance;
    }
  }
  if (best) return { kind: 'site', site: best, x: best.x, y: best.y };
  return { kind: 'station', x: state.map.station.x, y: state.map.station.y };
}

/**
 * One step of autopilot control for `state`. It scans when a site is in
 * range, collects by flying in close, and refuels at Helios Gate when low.
 */
export function autopilotControl(state) {
  // Parked at the gate refuelling: sit still until the tank is full again.
  if (state.docked && state.ship.fuel < LEAVE_AT) {
    return { steer: 0, thrust: false, brake: true, scan: false };
  }
  const target = autopilotTarget(state);
  let control;
  if (target.kind === 'station') {
    // Come home slow: overshooting the gate at full speed wastes fuel.
    control = steerToward(state.ship, target.x, target.y, STATION.dockRadius - 12, 170, 140);
  } else {
    const aim = siteApproachPoint(state.ship, target.site);
    control = steerToward(state.ship, aim.x, aim.y, 0);
  }
  if (!state.scanTarget && scannableSite(state)) control.scan = true;
  return control;
}
