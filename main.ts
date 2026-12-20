// Hand-in program for Cinder Coast Airlift: copies game/ and screenshots/
// into the output directory and writes dossier.json with the kit library.
// Runs twice in the grader and must write identical bytes both times, so
// the copy is sorted and nothing here reads a clock or a random source.
import { cpSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function copyTree(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  let count = 0;
  for (const entry of readdirSync(from, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const src = join(from, entry.name);
    const dst = join(to, entry.name);
    if (entry.isDirectory()) count += copyTree(src, dst);
    else if (entry.isFile()) { cpSync(src, dst); count += 1; }
  }
  return count;
}

mkdirSync(outDir, { recursive: true });
const gameFiles = copyTree(join(here, 'game'), join(outDir, 'game'));
const shotFiles = copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
if (shotFiles < 3 || shotFiles > 4) throw new Error(`expected 3-4 screenshots, found ${shotFiles}`);
console.log(`Cinder Coast Airlift: ${gameFiles} game files, ${shotFiles} screenshots, dossier ${dossier.length} bytes -> ${outDir}`);
