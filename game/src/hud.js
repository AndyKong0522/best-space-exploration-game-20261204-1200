import { linkWindow, separation } from './sector.js';
import { homeFuelEstimate, velocity } from './ship.js';

export function missionTime(seconds) {
  const whole = Math.floor(seconds);
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
}

function logRow(entry) {
  const row = document.createElement('li');
  const title = document.createElement('strong');
  const detail = document.createElement('p');
  const time = document.createElement('time');
  title.textContent = entry.title;
  detail.textContent = entry.detail;
  time.textContent = missionTime(entry.time);
  row.toggleAttribute('data-discovery', Boolean(entry.discovery));
  row.append(title, time, detail);
  return row;
}

export function createHud(sector) {
  const get = (id) => document.getElementById(id);
  const frame = get('frame');
  const fuel = get('fuel');
  const tank = get('tank');
  const propellant = tank.parentElement.querySelector('small');
  const ore = get('ore');
  const clock = get('clock');
  const target = get('target');
  const type = get('target-type');
  const distance = get('distance');
  const bearing = get('bearing');
  const reserve = get('reserve');
  const count = get('chart-count');
  const log = get('log');
  const signal = get('signal');
  const scan = get('scan');
  const land = get('land');
  const briefing = get('briefing');
  const debrief = get('debrief');
  const mute = get('mute');
  let lastEntry;

  get('title-sector').textContent = get('end-sector').textContent = `SECTOR  ${sector.name}`;
  get('flight-sector').textContent = sector.name;

  function text(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function showPhase(state) {
    frame.dataset.phase = state.phase;
    briefing.hidden = state.phase !== 'title';
    debrief.hidden = state.phase !== 'end';
  }

  function update(state, options) {
    const { ship, target: contact } = state;
    const remaining = Math.ceil(ship.fuel);
    const charted = sector.sites.filter((site) => site.scanned).length;
    text(fuel, String(remaining));
    tank.value = remaining;
    tank.classList.toggle('low', remaining <= 24);
    text(propellant, state.phase === 'flight' && ship.fuel < 15 ? 'PROPELLANT LOW' : 'PROPELLANT');
    text(ore, String(ship.ore).padStart(3, '0'));
    const seconds = Math.ceil(linkWindow - state.elapsed);
    text(clock, missionTime(seconds));
    clock.classList.toggle('low', seconds <= 12);
    text(target, contact.name);
    text(type, contact.kind);
    text(distance, `${Math.round(separation(ship, contact))} KM`);
    text(bearing, `${Math.round(velocity(ship))} KM/S`);
    const estimate = homeFuelEstimate(ship, sector.home);
    text(reserve, `~${estimate}%`);
    reserve.classList.toggle('low', estimate + 8 > remaining);
    text(count, `${charted}/${sector.sites.length} CHARTED`);
    text(signal, state.signal);
    const inactive = state.phase !== 'flight';
    scan.disabled = inactive || !options.scan;
    const site = options.landing;
    land.disabled = inactive || !options.slow || !site || (site === sector.home ? !charted : !site.scanned || site.harvested);
    text(land.lastChild, site === sector.home ? ' Dock' : ' Land');
    if (lastEntry !== state.log[0]) {
      log.replaceChildren(...state.log.map(logRow));
      lastEntry = state.log[0];
    }
  }

  function summarize(state) {
    const discoveries = state.log.filter((entry) => entry.discovery);
    const safe = state.result === 'docked';
    get('result').textContent = safe ? 'Survey transmitted' : state.result === 'fuel' ? 'Skiff out of fuel' : 'Link window closed';
    get('outcome').textContent = safe ? 'Kite Anchorage received your chart and cargo.' :
      `Probe transmitted the flight log. ${state.ship.ore} kg of cargo remains adrift.`;
    get('coverage').textContent = `${discoveries.length} / ${sector.sites.length}`;
    get('finds').textContent = String(discoveries.length);
    get('recovered').textContent = `${safe ? state.ship.ore : 0} kg`;
    get('archive').replaceChildren(...discoveries.slice().reverse().map(logRow));
    showPhase(state);
  }

  return {
    showPhase, update, summarize,
    setMute(value) {
      mute.textContent = value ? 'M · SOUND OFF' : 'M · SOUND ON';
      mute.setAttribute('aria-pressed', String(value));
      mute.setAttribute('aria-label', value ? 'Unmute sound' : 'Mute sound');
    },
  };
}
