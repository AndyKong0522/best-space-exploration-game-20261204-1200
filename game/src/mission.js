import { linkWindow, separation } from './sector.js';
import { flySkiff, landingRadius, landingSpeed, launchSkiff, scanRadius, velocity } from './ship.js';

export function createMission(sector, phase = 'title') {
  for (const site of sector.sites) {
    site.scanned = false;
    site.harvested = false;
  }
  return {
    phase, sector, ship: launchSkiff(), elapsed: 0, target: sector.sites[0], pulse: null,
    result: null, log: [{ title: 'Flight clearance', detail: 'First signal at Iska. Scan from the outer ring, then brake to land.', time: 0 }],
    signal: 'Approach Iska · fuel beacon detected',
  };
}

function record(state, title, detail, discovery = false) {
  state.log.unshift({ title, detail, time: state.elapsed, discovery });
}

export function flightOptions(state) {
  const { target, ship, sector } = state;
  const contacts = sector.sites.filter((site) => !site.scanned && separation(ship, site) <= scanRadius(ship, site));
  const nearby = [sector.home, ...sector.sites].filter((site) => separation(ship, site) <= landingRadius(site));
  const closest = (sites) => sites.find((site) => site === target) ??
    sites.reduce((best, site) => !best || separation(ship, site) < separation(ship, best) ? site : best, null);
  return { scan: closest(contacts), landing: closest(nearby), slow: velocity(ship) <= landingSpeed };
}

export function scanContact(state, contact) {
  const { ship, elapsed } = state;
  state.pulse = { x: ship.x, y: ship.y, time: elapsed, range: 77 + ship.lens, hit: Boolean(contact) };
  if (!contact) {
    state.signal = 'No uncharted contacts in scan range';
    return false;
  }
  state.target = contact;
  contact.scanned = true;
  if (contact.effect === 'lens') ship.lens += 34;
  const fuelCache = contact.effect === 'fuel';
  state.signal = fuelCache ? 'Fuel cache located · brake and land' : `Signal resolved · ${contact.find}`;
  record(state, contact.find, fuelCache ? `${contact.detail} Fuel cache below.` : contact.detail, true);
  return true;
}

export function landSkiff(state, options) {
  const { landing: site, slow } = options;
  if (!site || !slow) {
    state.signal = site ? 'Brake with S or ↓ to make contact' : 'Approach the site to land';
    return null;
  }
  if (site === state.sector.home) {
    if (state.sector.sites.some((contact) => contact.scanned)) return finish(state, 'docked');
    state.signal = 'Chart a signal before ending the expedition';
    return null;
  }
  if (!site.scanned || site.harvested) {
    state.signal = site.harvested ? 'Cargo already recovered here' : 'Scan this site to find a safe landing point';
    return null;
  }
  state.target = site;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.pulse = { x: site.x, y: site.y, time: state.elapsed, range: 68, hit: true };
  site.harvested = true;
  state.ship.ore += site.ore;
  const fuel = site.effect === 'fuel' ? Math.min(33, Math.ceil(100 - state.ship.fuel)) : 0;
  state.ship.fuel = Math.min(100, state.ship.fuel + fuel);
  const recovery = `+${site.ore} kg ore${fuel ? ` · +${fuel}% fuel` : ''}`;
  state.signal = recovery;
  record(state, `${site.name} recovery`, recovery);
  return 'land';
}

function finish(state, result) {
  state.phase = 'end';
  state.result = result;
  state.ship.thrust = 0;
  state.ship.braking = false;
  return result;
}

export function advanceMission(state, keys, dt) {
  state.elapsed = Math.min(linkWindow, state.elapsed + dt);
  if (flySkiff(state.ship, keys, state.sector, state.elapsed, dt)) {
    state.signal = 'Debris impact · 9% fuel lost';
    record(state, 'Debris impact', 'Propellant line lost 9% fuel.');
    if (state.ship.fuel > 0) return 'impact';
  }
  if (state.ship.fuel <= 0) return finish(state, 'fuel');
  if (state.elapsed >= linkWindow) return finish(state, 'window');
  if (state.ship.fuel < 15 && !state.signal.startsWith('Reserve')) {
    state.signal = 'Reserve low · plot a return to Kite Anchorage';
  }
  return null;
}
