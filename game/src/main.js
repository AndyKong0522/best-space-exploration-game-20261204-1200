import { generateSector, separation } from './sector.js';
import { velocity } from './ship.js';
import { createMission, flightOptions, scanContact, landSkiff, advanceMission } from './mission.js';
import { bindControls } from './input.js';
import { createFlightAudio } from './audio.js';
import { createHud } from './hud.js';
import { createSectorRenderer } from './render.js';

const seedText = new URLSearchParams(location.search).get('seed');
const seed = seedText && /^\d+$/.test(seedText) ? Number(seedText) >>> 0 : crypto.getRandomValues(new Uint32Array(1))[0];
const canvas = document.getElementById('space');
const sector = generateSector(seed);
const route = [...sector.sites, sector.home];
const renderer = createSectorRenderer(canvas, sector);
const hud = createHud(sector);
const audio = createFlightAudio();
let state = createMission(sector);
const input = bindControls(command, () => state.phase === 'flight');
let previous = performance.now();
let accumulator = 0;
const step = 1 / 120;

function launch() {
  audio.arm();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  input.reset();
  renderer.reset();
  state = createMission(sector, 'flight');
  accumulator = 0;
  hud.showPhase(state);
}

function resolveEvent(event) {
  if (event === 'impact') audio.impact();
  if (event === 'land') audio.land();
  if (event === 'docked') audio.dock();
  if (state.phase === 'end') {
    input.reset();
    hud.summarize(state);
  }
}

function command(action, reverse = false) {
  if (action === 'mute') {
    hud.setMute(audio.toggle());
    return;
  }
  if (action === 'restart' || (action === 'confirm' && state.phase !== 'flight')) {
    launch();
    return;
  }
  if (state.phase !== 'flight') return;
  if (action === 'target') {
    const index = route.indexOf(state.target);
    state.target = route[(index + route.length + (reverse ? -1 : 1)) % route.length];
    return;
  }
  if (action === 'home') {
    state.target = sector.home;
    return;
  }
  if (action === 'scan') {
    audio.scan();
    if (scanContact(state, flightOptions(state).scan)) audio.discovery();
  }
  if (action === 'land') resolveEvent(landSkiff(state, flightOptions(state)));
}

function pickTarget(event) {
  if (state.phase !== 'flight') return;
  const rect = canvas.getBoundingClientRect();
  const pointer = { x: (event.clientX - rect.left) * 960 / rect.width, y: (event.clientY - rect.top) * 540 / rect.height };
  const site = route.find((contact) =>
    separation(pointer, contact) <= contact.radius + 13 ||
    (Math.abs(pointer.x - contact.x) < 44 && pointer.y >= contact.y + contact.radius && pointer.y <= contact.y + contact.radius + 34),
  );
  if (site) state.target = site;
}

function frame(now) {
  const dt = Math.min(.075, (now - previous) / 1000);
  previous = now;
  if (state.phase === 'flight' && !document.hidden) {
    accumulator += dt;
    const controls = input.flight();
    while (accumulator >= step && state.phase === 'flight') {
      accumulator -= step;
      const event = advanceMission(state, controls, step);
      if (event) resolveEvent(event);
    }
  }
  if (state.phase !== 'title') hud.update(state, flightOptions(state));
  audio.update(state.phase === 'flight' && !document.hidden, state.ship.thrust, velocity(state.ship));
  renderer.draw(state, now / 1000, dt);
  requestAnimationFrame(frame);
}

for (const [id, action] of [['launch', 'confirm'], ['again', 'restart'], ['mute', 'mute'], ['scan', 'scan'], ['land', 'land']]) {
  document.getElementById(id).addEventListener('click', (event) => {
    event.currentTarget.blur();
    command(action);
  });
}
canvas.addEventListener('pointerdown', pickTarget);
document.addEventListener('visibilitychange', () => input.reset());
hud.showPhase(state);
requestAnimationFrame(frame);
