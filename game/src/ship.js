import { bounds, driftPosition, separation } from './sector.js';

export function launchSkiff() {
  return { x: 178, y: 277, vx: 0, vy: 0, angle: 0, fuel: 100, ore: 0, lens: 0, thrust: 0, braking: false, bump: 0 };
}

export const velocity = (ship) => Math.hypot(ship.vx, ship.vy);
export const scanRadius = (ship, site) => site.radius + 48 + ship.lens;
export const landingRadius = (site) => site.radius + 22;
export const landingSpeed = 36;

export function homeFuelEstimate(ship, home) {
  const distance = Math.max(0, separation(ship, home) - landingRadius(home));
  const load = Math.min(ship.ore / 200, 1);
  return Math.ceil(distance / (112 - 28 * load) * (7.6 + 2.4 * load) + (distance ? 5 : 0));
}

export function flySkiff(ship, keys, sector, elapsed, dt) {
  ship.angle += keys.turn * 3.05 * dt;
  ship.thrust = keys.thrust && ship.fuel > 0 ? 1 : 0;
  ship.braking = keys.brake;
  const load = Math.min(ship.ore / 200, 1);
  const acceleration = ship.thrust * (119 - load * 33) * dt;
  ship.vx += Math.cos(ship.angle) * acceleration;
  ship.vy += Math.sin(ship.angle) * acceleration;
  const drag = Math.exp(-(keys.brake ? 4.75 : .48) * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = velocity(ship);
  const maximum = 125 - load * 32;
  if (speed > maximum) {
    ship.vx *= maximum / speed;
    ship.vy *= maximum / speed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.fuel = Math.max(0, ship.fuel - dt * (.85 + ship.thrust * (6.75 + load * 2.4)));
  constrainSkiff(ship);
  ship.bump = Math.max(0, ship.bump - dt);
  if (ship.bump > 0) return false;
  for (const rock of sector.rocks) {
    const center = driftPosition(rock, elapsed);
    if (separation(ship, center) >= rock.radius + 9) continue;
    const angle = Math.atan2(ship.y - center.y, ship.x - center.x);
    ship.vx = Math.cos(angle) * 60;
    ship.vy = Math.sin(angle) * 60;
    ship.fuel = Math.max(0, ship.fuel - 9);
    ship.bump = 1.4;
    return true;
  }
  return false;
}

function constrainSkiff(ship) {
  if (ship.x < bounds.left || ship.x > bounds.right) ship.vx *= -.36;
  if (ship.y < bounds.top || ship.y > bounds.bottom) ship.vy *= -.36;
  ship.x = Math.max(bounds.left, Math.min(bounds.right, ship.x));
  ship.y = Math.max(bounds.top, Math.min(bounds.bottom, ship.y));
}
