// The survey ship: position, velocity and heading, with thrust, drag and a
// fuel tank. Pure numbers in, pure numbers out — no drawing, no input here.

import { FIELD, SHIP } from './config.js';

/** The ship as it leaves Helios Gate: parked beside the station, nose right. */
export function createShip() {
  return {
    x: 215,
    y: 360,
    vx: 0,
    vy: 0,
    angle: 0,
    fuel: 100,
    thrusting: false,
  };
}

/**
 * Advance the ship one fixed step. `steer` is -1 (left), 0 or 1; `thrust` and
 * `brake` are booleans. Returns the fuel burned this step.
 */
export function stepShip(ship, steer, thrust, brake, dt) {
  ship.angle += steer * SHIP.turnSpeed * dt;
  let burned = 0;
  if (thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    burned = SHIP.fuelBurn * dt;
    ship.fuel = Math.max(0, ship.fuel - burned);
    ship.thrusting = true;
  } else {
    ship.thrusting = false;
  }
  if (brake) {
    const slow = Math.max(0, 1 - 3.2 * dt);
    ship.vx *= slow;
    ship.vy *= slow;
  }
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
  if (ship.x > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
  if (ship.y < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
  if (ship.y > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
  return burned;
}

/** Push the ship out of a circle it has flown into, with a soft bounce. */
export function bounceOff(ship, cx, cy, radius) {
  const dx = ship.x - cx;
  const dy = ship.y - cy;
  const distance = Math.hypot(dx, dy);
  const minDistance = radius + SHIP.radius;
  if (distance >= minDistance || distance === 0) return false;
  const nx = dx / distance;
  const ny = dy / distance;
  ship.x = cx + nx * minDistance;
  ship.y = cy + ny * minDistance;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.6 * into * nx;
    ship.vy -= 1.6 * into * ny;
  }
  return true;
}

/** Straight-line distance from the ship to a point. */
export function distanceTo(ship, x, y) {
  return Math.hypot(ship.x - x, ship.y - y);
}

/** The ship's speed in pixels per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
