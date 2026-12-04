// Starlight Voyage's entry program (Node 22, standard library only): it
// hands the game in. It copies this directory's game/ and screenshots/ to
// /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, which is what the
// gate compares byte for byte. The program runs twice and both runs must
// write the same bytes: nothing here reads the clock, the environment's
// randomness, or anything outside this repository.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest
// refuse an entry the scorer would refuse anyway (more than 4 screenshots
// or one over 256 KiB; more than 993 files in game/ or 48 MiB of game files
// in all; a path under game/ over 1000 bytes). game/ counts beside /output's
// own 1000-entry cap, its screenshots/ and dossier.json.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Walk a directory tree the way the dossier does, and list every cap the
// entry breaks, so a local run names the problem instead of stopping at
// the first one buildDossier meets.
function checkTree(root: string, label: string, maxEntries: number, maxBytes: number): string[] {
  const problems: string[] = [];
  let entries = 0;
  let bytes = 0;
  const stack: string[] = [''];
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true });
    } catch {
      problems.push(`${label}/ cannot be read`);
      return problems;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        problems.push(`${label}/${path}: path is over ${GAME_PATH_MAX_BYTES} bytes`);
      }
      const full = join(root, path);
      const stat = lstatSync(full);
      if (stat.isDirectory()) stack.push(path);
      else if (stat.isFile()) bytes += stat.size;
      else problems.push(`${label}/${path}: not a plain file or directory`);
    }
  }
  if (entries > maxEntries) problems.push(`${label}/ has ${entries} entries (max ${maxEntries})`);
  if (bytes > maxBytes) problems.push(`${label}/'s files come to ${bytes} bytes (max ${maxBytes})`);
  return problems;
}

function checkShots(dir: string): string[] {
  const problems: string[] = [];
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) return ['screenshots/ is missing'];
  const names = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  if (names.length === 0) problems.push('screenshots/ holds no image');
  if (names.length > DOSSIER_MAX_IMAGES) problems.push(`screenshots/ has ${names.length} files (max ${DOSSIER_MAX_IMAGES})`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: bad name (letters, digits and . _ -, 1 to 128 characters)`);
      continue;
    }
    const file = join(shotsDir, name);
    const stat = lstatSync(file);
    if (!stat.isFile()) {
      problems.push(`screenshots/${name}: not a plain file`);
      continue;
    }
    if (stat.size > DOSSIER_MAX_BYTES) problems.push(`screenshots/${name} is ${stat.size} bytes (max ${DOSSIER_MAX_BYTES})`);
    const head = readFileSync(file).subarray(0, 8);
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      problems.push(`screenshots/${name}: neither a PNG nor a JPEG`);
    }
  }
  return problems;
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const problems: string[] = [];
problems.push(...checkTree(join(out, 'game'), 'game', caps.game_max_files ?? 993, caps.game_max_bytes ?? 50331648));
const indexStat = (() => {
  try {
    return lstatSync(join(out, 'game', 'index.html'));
  } catch {
    return null;
  }
})();
if (!indexStat) problems.push('game/index.html is missing');
else if (indexStat.size > INDEX_HTML_MAX_BYTES) problems.push(`game/index.html is ${indexStat.size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
problems.push(...checkShots(out));
if (problems.length > 0) fail(`no dossier.json written: ${problems.join('; ')}`);

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) fail(`no dossier.json written: ${err.message}`);
  throw err;
}
