import { randomStream } from './sector.js';

const palettes = {
  glass: [[82, 46, 67], [236, 131, 101], [255, 235, 184]],
  ring: [[29, 43, 88], [100, 154, 176], [227, 235, 225]],
  reef: [[17, 63, 83], [44, 146, 121], [191, 240, 184]],
  ember: [[60, 33, 56], [185, 65, 58], [255, 193, 117]],
  brine: [[40, 59, 91], [103, 162, 192], [230, 242, 238]],
};

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (t) => t * t * (3 - 2 * t);

function lattice(x, y, seed) {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed | 0;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function noise(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const u = ease(x - ix);
  const v = ease(y - iy);
  return mix(
    mix(lattice(ix, iy, seed), lattice(ix + 1, iy, seed), u),
    mix(lattice(ix, iy + 1, seed), lattice(ix + 1, iy + 1, seed), u), v,
  );
}

function turbulence(x, y, seed) {
  return noise(x, y, seed) * .55 + noise(x * 2.17, y * 2.17, seed + 12) * .29 +
    noise(x * 4.41, y * 4.41, seed + 31) * .12 + noise(x * 9, y * 9, seed + 70) * .04;
}

function pixelCanvas(width, height, shade) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = shade(x, y);
      if (!pixel) continue;
      const offset = (y * width + x) * 4;
      image.data[offset] = pixel[0];
      image.data[offset + 1] = pixel[1];
      image.data[offset + 2] = pixel[2];
      image.data[offset + 3] = pixel[3] ?? 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function paintNebula(seed) {
  const terrain = pixelCanvas(480, 270, (x, y) => {
    const bend = Math.sin(x / 106 + .45) * 31;
    const band = Math.exp(-((y - 164 + .23 * x - bend) ** 2) / 2600);
    const cloud = turbulence(x / 74, y / 59, seed + 480);
    const dust = turbulence(x / 24 + cloud * 4, y / 23, seed + 123);
    const glow = band * clamp((cloud - .29) * 2.2) * (.34 + dust);
    const jade = clamp(x / 430);
    return [6 + glow * mix(102, 21, jade), 11 + glow * mix(51, 80, jade), 22 + glow * 99];
  });
  const sky = document.createElement('canvas');
  sky.width = 960;
  sky.height = 540;
  const ctx = sky.getContext('2d');
  const random = randomStream(seed + 702);
  ctx.drawImage(terrain, 0, 0, 960, 540);
  for (let i = 0; i < 950; i++) {
    const x = random() * 960;
    const y = random() * 540;
    const size = random();
    ctx.fillStyle = i % 6 === 0 ? '#e8c7a8' : '#c7e6f5';
    ctx.globalAlpha = .12 + size ** 2 * .65;
    ctx.beginPath();
    ctx.arc(x, y, .22 + size ** 5 * 1.17, 0, Math.PI * 2);
    ctx.fill();
    if (size > .984) {
      ctx.globalAlpha = .24;
      ctx.fillRect(x - 4, y - .35, 8, .7);
      ctx.fillRect(x - .35, y - 4, .7, 8);
    }
  }
  return sky;
}

export function paintGlobe(id, seed, radius) {
  const size = radius * 2;
  const colors = palettes[id] ?? palettes.glass;
  return pixelCanvas(size, size, (x, y) => {
    const u = (x + .5) / radius - 1;
    const v = (y + .5) / radius - 1;
    const disc = u * u + v * v;
    if (disc >= 1) return;
    const z = Math.sqrt(1 - disc);
    const longitude = Math.atan2(u, z);
    const latitude = Math.asin(v);
    const grain = turbulence(longitude * 5 + 20, latitude * 5 + 20, seed);
    const flow = turbulence(longitude * 2 + 9, latitude * 8 + 15, seed + 13);
    const stripes = .5 + .5 * Math.sin(latitude * (id === 'ring' ? 42 : 21) + flow * 9 + longitude * 1.7);
    let texture = (grain - .29) * 1.6 + stripes * .24;
    if (id === 'ring') texture = flow * .68 + stripes * .32;
    if (id === 'reef') texture = (grain - .36) * 2.05 + flow * .32 + (stripes ** 6) * .14;
    if (id === 'ember') texture = grain * .72 + .47 * Math.exp(-((flow - .49) ** 2) * 420);
    texture = clamp(texture);
    const shade = clamp((-.56 * u - .38 * v + .66 * z) * 1.24 + .05);
    const glow = (.3 + .7 * shade) * (1 - z) ** 3;
    const rgb = colors[0].map((start, i) => {
      const pigment = texture < .55 ? mix(start, colors[1][i], texture / .55) :
        mix(colors[1][i], colors[2][i], (texture - .55) / .45);
      return pigment * (.16 + .9 * shade) + glow * colors[2][i] * .55 + 5;
    });
    return [...rgb, clamp((1 - disc) * radius * .75) * 255];
  });
}

export function orbitRings(ctx, x, y, radius, front) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-.41);
  if (front) {
    ctx.beginPath();
    ctx.rect(-radius * 2, 0, radius * 4, radius);
    ctx.clip();
  }
  for (let i = 0; i < 24; i++) {
    if (i === 7 || i === 17 || i === 18) continue;
    ctx.strokeStyle = i % 3 === 0 ? '#a5d5df' : '#a4b2e1';
    ctx.globalAlpha = .13 + (Math.sin(i * 2.2) + 1) * .16;
    ctx.lineWidth = radius / 62;
    const r = radius * (1.23 + i * .025);
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * .27, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
