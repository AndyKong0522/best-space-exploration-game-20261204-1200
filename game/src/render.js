import { bounds, driftPosition, randomStream } from './sector.js';
import { orbitRings, paintGlobe, paintNebula } from './orbit-art.js';
import { scanRadius } from './ship.js';

const TAU = Math.PI * 2;
const mint = '#a6f5dd';

function circle(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
}

function path(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

function label(ctx, string, x, y, color, size = 11, align = 'left') {
  ctx.font = `600 ${size}px Consolas, monospace`;
  ctx.textAlign = align;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#07111d';
  ctx.strokeText(string, x, y);
  ctx.fillStyle = color;
  ctx.fillText(string, x, y);
}

function drawSkiff(ctx, x, y, angle, thrust, seconds, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  if (thrust) {
    const flame = ctx.createLinearGradient(-49, 0, -10, 0);
    flame.addColorStop(0, '#4ebdf900');
    flame.addColorStop(.64, '#4ebdf9bb');
    flame.addColorStop(1, '#e0ffec');
    ctx.fillStyle = flame;
    const flare = -44 - Math.sin(seconds * 42) * 7;
    for (const y of [-5, 5]) {
      path(ctx, [[-11, y - 3], [flare, y], [-11, y + 3]]);
      ctx.fill();
    }
  }
  path(ctx, [[20, 0], [4, 6], [-9, 14], [-15, 14], [-11, 5], [-16, 0], [-11, -5], [-15, -14], [-9, -14], [4, -6]]);
  ctx.shadowBlur = 13;
  ctx.shadowColor = '#5deddf';
  ctx.fillStyle = '#effbf0';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#15374a';
  ctx.lineWidth = 1.25;
  ctx.stroke();
  path(ctx, [[13, 0], [1, 4], [-8, 3], [-4, 0], [-8, -3], [1, -4]]);
  ctx.fillStyle = '#166075';
  ctx.fill();
  ctx.fillStyle = '#f7ad75';
  ctx.fillRect(-12, -11, 5, 2.5);
  ctx.fillRect(-12, 8.5, 5, 2.5);
  ctx.restore();
}

export function createSectorRenderer(canvas, sector) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const sky = paintNebula(sector.seed);
  const hero = paintGlobe('ring', sector.seed + 64, 265);
  const textures = new Map();
  const particles = [];
  const dust = randomStream(sector.seed + 807);
  let exhaust = 0;

  for (const site of sector.sites) {
    if (site.id === 'wake' || site.id === 'wreck') continue;
    textures.set(site.id, paintGlobe(site.id, site.seed, site.radius * 2));
  }

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
  }
  window.addEventListener('resize', resize);
  resize();

  function title(time) {
    ctx.drawImage(sky, 0, 0);
    atmosphere(759, 297, 224, '#82dbed');
    orbitRings(ctx, 759, 297, 215, false);
    ctx.drawImage(hero, 544, 82, 430, 430);
    orbitRings(ctx, 759, 297, 215, true);
    const shade = ctx.createLinearGradient(0, 0, 590, 0);
    shade.addColorStop(0, '#050b16');
    shade.addColorStop(.62, '#050b16eb');
    shade.addColorStop(1, '#050b1600');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 600, 540);
    ctx.strokeStyle = '#a6f5dd45';
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.moveTo(501, 460);
    ctx.quadraticCurveTo(701, 386, 887, 60);
    ctx.stroke();
    ctx.setLineDash([]);
    drawSkiff(ctx, 673, 372 + Math.sin(time) * 3, -.66, 1, time, 1.5);
    label(ctx, 'NACRE VEIL  /  OUTER SURVEY', 932, 506, '#b9dadd', 12, 'right');
  }

  function atmosphere(x, y, radius, hue) {
    const tint = ctx.createRadialGradient(x, y, radius * .72, x, y, radius * 1.46);
    tint.addColorStop(0, hue + '00');
    tint.addColorStop(.43, hue + '43');
    tint.addColorStop(1, hue + '00');
    ctx.fillStyle = tint;
    circle(ctx, x, y, radius * 1.46);
    ctx.fill();
  }

  function drawGrid() {
    ctx.strokeStyle = '#7199ae24';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 32; x < 700; x += 66) {
      ctx.moveTo(x + .5, 113);
      ctx.lineTo(x + .5, 467);
    }
    for (let y = 114; y < 467; y += 44) {
      ctx.moveTo(32, y + .5);
      ctx.lineTo(692, y + .5);
    }
    ctx.stroke();
    ctx.strokeStyle = '#7199ae68';
    ctx.strokeRect(bounds.left + .5, bounds.top + .5, bounds.right - bounds.left, bounds.bottom - bounds.top);
    label(ctx, '✦  SECTOR CHART', 33, 98, '#cae7ee', 13);
    label(ctx, '◆ STATION     ○ WORLD     ◇ SIGNAL', 689, 98, '#9cb4c1', 10, 'right');
    label(ctx, '0 ├────┤ 66 KM', 33, 482, '#9cb4c1', 10);
  }

  function drawSite(site, target, status, time) {
    const { x, y, radius, hue, id } = site;
    const image = textures.get(id);
    const selected = site === target;
    atmosphere(x, y, Math.max(radius, 14), hue);
    if (selected) {
      ctx.lineWidth = 1;
      ctx.strokeStyle = hue + '9e';
      ctx.setLineDash([5, 5]);
      circle(ctx, x, y, radius + 10);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (image) {
      if (id === 'ring') orbitRings(ctx, x, y, radius, false);
      ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
      if (id === 'ring') orbitRings(ctx, x, y, radius, true);
    } else {
      drawSignal(site, time);
    }
    const title = site.name.toUpperCase();
    label(ctx, title, x, y + radius + 21, selected ? '#f8fffb' : '#c8dde4', 13, 'center');
    const detail = id === 'home' ? 'HOME STATION' : site.harvested ? '◆ RECOVERED' : site.scanned ? '✓ CHARTED' : site.kind.toUpperCase();
    label(ctx, detail, x, y + radius + 34, hue, 9.5, 'center');
    if (selected && status && id !== 'home' && !site.scanned) {
      ctx.strokeStyle = hue + '55';
      circle(ctx, x, y, status);
      ctx.stroke();
    }
  }

  function drawSignal(site, time) {
    const { x, y, hue, id, radius } = site;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(id === 'home' ? Math.PI / 4 : id === 'wake' ? time * .55 : -.48);
    ctx.strokeStyle = hue;
    ctx.lineWidth = id === 'wake' ? 1 : 2;
    ctx.fillStyle = '#163441';
    if (id === 'home') {
      ctx.strokeRect(-11, -11, 22, 22);
      ctx.fillRect(-8, -8, 16, 16);
      ctx.strokeRect(-3, -17, 6, 34);
      ctx.strokeRect(-17, -3, 34, 6);
      ctx.fillStyle = hue;
      ctx.fillRect(-3, -3, 6, 6);
    } else if (id === 'wake') {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, radius, radius * .34, i * Math.PI / 3, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#f7eaff';
      circle(ctx, 0, 0, 3 + Math.sin(time * 4));
      ctx.fill();
    } else {
      path(ctx, [[-15, -5], [6, -7], [15, -2], [10, 4], [2, 4], [-1, 9], [-6, 3], [-14, 6]]);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe6c1';
      ctx.fillRect(4, -3, 5, 3);
    }
    ctx.restore();
  }

  function drawRock(rock, elapsed) {
    const { x, y } = driftPosition(rock, elapsed);
    const radius = rock.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.phase + elapsed * .29);
    const face = ctx.createLinearGradient(-radius, -radius, radius, radius);
    face.addColorStop(0, '#ae9aa3');
    face.addColorStop(.52, '#645e76');
    face.addColorStop(1, '#31334b');
    const points = rock.shape.map((size, i) => {
      const angle = i / rock.shape.length * TAU;
      return [Math.cos(angle) * radius * size, Math.sin(angle) * radius * size];
    });
    path(ctx, points);
    ctx.fillStyle = face;
    ctx.fill();
    ctx.strokeStyle = '#b5adc26d';
    ctx.stroke();
    ctx.restore();
  }

  function updateParticles(ship, dt) {
    exhaust += ship.thrust * dt;
    if (exhaust > .022) {
      exhaust %= .022;
      const back = ship.angle + Math.PI;
      const angle = back + (dust() - .5) * .46;
      particles.push({
        x: ship.x + Math.cos(back) * 12, y: ship.y + Math.sin(back) * 12,
        vx: Math.cos(angle) * 70 + ship.vx * .25, vy: Math.sin(angle) * 70 + ship.vy * .25,
        life: .4 + dust() * .55, size: 1 + dust() * 2.1,
      });
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const spark = particles[i];
      spark.life -= dt;
      if (spark.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      ctx.globalAlpha = spark.life * .75;
      ctx.fillStyle = i % 3 ? '#68dded' : '#ffd39e';
      circle(ctx, spark.x, spark.y, spark.size);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPulse(pulse, elapsed) {
    if (!pulse || elapsed - pulse.time > 2.3) return;
    const age = elapsed - pulse.time;
    const ink = pulse.hit ? mint : '#81b9e9';
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const offset = age - i * .18;
      if (offset <= 0 || offset > 1.75) continue;
      ctx.globalAlpha = (1 - offset / 1.75) * .76;
      ctx.strokeStyle = ink;
      ctx.shadowColor = ink;
      ctx.shadowBlur = 11;
      ctx.lineWidth = i === 0 ? 1.7 : .8;
      circle(ctx, pulse.x, pulse.y, 7 + offset * pulse.range * .85);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDriftVector(ship) {
    if (Math.hypot(ship.vx, ship.vy) < 15) return;
    const angle = Math.atan2(ship.vy, ship.vx);
    const reach = 22 + Math.hypot(ship.vx, ship.vy) * .33;
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(angle);
    ctx.strokeStyle = '#b7edf2a0';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(reach, 0);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(reach - 4, -3);
    ctx.lineTo(reach, 0);
    ctx.lineTo(reach - 4, 3);
    ctx.stroke();
    ctx.restore();
  }

  function flight(state, dt) {
    const { ship, target, elapsed, pulse } = state;
    ctx.drawImage(sky, 0, 0);
    drawGrid();
    ctx.save();
    ctx.strokeStyle = '#c4f8dd64';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();
    for (const site of [sector.home, ...sector.sites]) drawSite(site, target, scanRadius(ship, target), elapsed);
    for (const rock of sector.rocks) drawRock(rock, elapsed);
    updateParticles(ship, dt);
    drawPulse(pulse, elapsed);
    drawDriftVector(ship);
    drawSkiff(ctx, ship.x, ship.y, ship.angle, ship.thrust, elapsed);
    label(ctx, 'SKIFF', ship.x, ship.y - 20, mint, 10, 'center');
    if (ship.braking || ship.bump > 1) {
      ctx.strokeStyle = ship.braking ? '#8ae4ff' : '#ffb27e';
      circle(ctx, ship.x, ship.y, 22 + Math.sin(elapsed * 14) * 2);
      ctx.stroke();
    }
  }

  return {
    draw(state, time, dt) {
      ctx.setTransform(canvas.width / 960, 0, 0, canvas.height / 540, 0, 0);
      if (state.phase === 'title') title(time);
      else flight(state, dt);
    },
    reset() { particles.length = 0; exhaust = 0; },
  };
}
