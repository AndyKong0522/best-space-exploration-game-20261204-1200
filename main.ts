import { closeSync, cpSync, lstatSync, mkdirSync, openSync, readdirSync, readSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const entry = fileURLToPath(new URL('./', import.meta.url));
const destination = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const limits = {
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  text_max_bytes: 160 * 1024,
} satisfies DossierCaps;

function diagnose(directory: string) {
  const issues: string[] = [];
  const inspect = (read: () => void, label: string) => {
    try {
      read();
    } catch {
      issues.push(`dossier: cannot read ${label}`);
    }
  };
  let entries = 0;
  let bytes = 0;
  function measure(prefix: string) {
    const label = prefix ? `game/${prefix}` : 'game';
    inspect(() => {
      for (const item of readdirSync(join(directory, label), { withFileTypes: true })) {
        const path = prefix ? `${prefix}/${item.name}` : item.name;
        const length = Buffer.byteLength(path);
        entries++;
        if (length > limits.game_path_max_bytes) issues.push(`dossier cap: game/${path} path is ${length} bytes (max ${limits.game_path_max_bytes})`);
        if (item.isDirectory()) measure(path);
        else if (item.isFile()) bytes += lstatSync(join(directory, 'game', path)).size;
        else issues.push(`dossier: game/${path} is not a plain file or directory`);
      }
    }, label);
  }
  measure('');
  if (entries > limits.game_max_files) issues.push(`dossier cap: game/ has ${entries} entries (max ${limits.game_max_files})`);
  if (bytes > limits.game_max_bytes) issues.push(`dossier cap: game/ has ${bytes} bytes (max ${limits.game_max_bytes})`);
  inspect(() => {
    const index = lstatSync(join(directory, 'game', 'index.html'));
    if (!index.isFile()) issues.push('dossier: game/index.html is not a regular file');
    if (index.size > INDEX_HTML_MAX_BYTES) issues.push(`dossier cap: game/index.html has ${index.size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
  }, 'game/index.html');
  inspect(() => {
    const shots = readdirSync(join(directory, 'screenshots'), { withFileTypes: true })
      .filter((item) => item.isFile() && !item.name.startsWith('.'));
    if (shots.length > limits.screenshots.max) issues.push(`dossier cap: screenshots/ has ${shots.length} files (max ${limits.screenshots.max})`);
    if (!shots.length) issues.push('dossier: screenshots/ contains no renders');
    for (const shot of shots) {
      const label = `screenshots/${shot.name}`;
      inspect(() => {
        if (!/^[a-z\d_][a-z\d_.-]{0,127}$/i.test(shot.name)) issues.push(`dossier: ${label} has an invalid screenshot name`);
        const file = join(directory, label);
        const size = lstatSync(file).size;
        if (size > limits.screenshots.max_bytes) issues.push(`dossier cap: ${label} has ${size} bytes (max ${limits.screenshots.max_bytes})`);
        const head = Buffer.alloc(8);
        const handle = openSync(file, 'r');
        try {
          readSync(handle, head, 0, head.length, 0);
        } finally {
          closeSync(handle);
        }
        const magic = head.toString('hex');
        if (magic !== '89504e470d0a1a0a' && !magic.startsWith('ffd8ff')) issues.push(`dossier: ${label} is neither a PNG nor a JPEG`);
      }, label);
    }
  }, 'screenshots/');
  return issues;
}

mkdirSync(destination, { recursive: true });
cpSync(join(entry, 'game'), join(destination, 'game'), { recursive: true });
mkdirSync(join(destination, 'screenshots'), { recursive: true });
if (readdirSync(entry).includes('screenshots')) cpSync(join(entry, 'screenshots'), join(destination, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(destination, limits);
  writeFileSync(join(destination, 'dossier.json'), dossier);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  const details = diagnose(destination);
  const header = 'main.ts: no dossier.json written';
  console.error(details.length ? [
    `${header}: buildDossier refuses this entry (${details.length} ${details.length === 1 ? 'reason' : 'reasons'}):`,
    ...details.map((detail) => `  ${detail}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n') : `${header}: ${error.message}`);
  process.exitCode = 1;
}
