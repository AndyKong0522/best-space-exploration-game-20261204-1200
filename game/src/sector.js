export const bounds = { left: 32, right: 691, top: 114, bottom: 466 };
export const linkWindow = 54;
export const station = { id: 'home', name: 'Kite Anchorage', kind: 'Home station', x: 145, y: 277, radius: 16, hue: '#a6f5dd' };

const landmarks = [
  ['glass', 'Iska', 'Glass moon', 339, 277, 43, '#f5bc87', 'Silica Choir', 'Hollow glass needles ring in the solar wind.', 24, 'fuel'],
  ['ring', 'Nacre Veil', 'Ringed giant', 520, 180, 52, '#adc8df', 'Pearl Front', 'An aurora is fossilizing in the rings.', 37, ''],
  ['wake', 'Threadwake', 'Lens anomaly', 274, 158, 19, '#c5affe', 'Folded Light', 'The recovered lens extends scan range by 34 km.', 16, 'lens'],
  ['reef', 'Viridian Reef', 'Ocean world', 483, 386, 39, '#7fddbb', 'Lantern Bloom', 'Living shoals flash across the terminator.', 48, ''],
  ['wreck', 'The Ravel', 'Drifting derelict', 627, 304, 17, '#ffbf89', 'Ember Hold', 'A sealed cargo hold survived the crossing.', 86, ''],
  ['ember', 'Orrin Deep', 'Volcanic world', 621, 401, 33, '#f19a87', 'Mantle Archive', 'Basalt layers preserve the first starfall.', 74, ''],
  ['brine', 'Saltmere', 'Brine moon', 210, 402, 26, '#96becf', 'Blue Caverns', 'Tidal ice shelters an untouched brine lake.', 32, ''],
];

export function randomStream(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export function generateSector(seed) {
  const random = randomStream(seed);
  const label = ['SABLE CURRENT', 'LUMEN REACH', 'CINDER TIDE', 'MOTH VEIL'][seed % 4];
  const name = `${label} / ${String(1 + seed % 97).padStart(2, '0')}`;
  const jitter = (span) => (random() - .5) * span;
  const frontier = random() > .46;
  const sites = landmarks.map(([id, name, kind, x, y, radius, hue, find, detail, ore, effect]) => ({
    id, name, kind, x: x + jitter(id === 'glass' ? 24 : 39),
    y: y + (id === 'glass' ? 0 : jitter(18)) + (frontier && id === 'wreck' ? -45 : 0),
    radius, hue, find, detail, ore: ore + Math.floor(random() * (x > 600 ? 19 : 5)),
    effect, seed: Math.floor(random() * 900000) + 1, scanned: false, harvested: false,
  }));
  const drifts = [[394, 173], [394, 365], [568, 352], [584, 260], [309, 416], [115, 369], [462, 265], [194, 205], [666, 224]];
  if (frontier) drifts.push([540, 307], [442, 316], [668, 337]);
  const rocks = drifts.map(([x, y]) => ({
    x: x + jitter(14), y: y + jitter(18), orbit: 7 + random() * 12,
    phase: random() * Math.PI * 2, rate: .19 + random() * .23, radius: 4 + random() * 7,
    shape: Array.from({ length: 8 }, () => .62 + random() * .38),
  }));
  return { name, sites, rocks, home: station, seed };
}

export function driftPosition(rock, seconds) {
  const angle = rock.phase + rock.rate * seconds;
  return { x: rock.x + Math.cos(angle) * rock.orbit, y: rock.y + Math.sin(angle) * rock.orbit * .72 };
}

export function separation(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
