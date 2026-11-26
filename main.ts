// Island Ring Rally — the handover program (Node 22, standard library only).
//
// The game itself is the game/ folder beside this file: plain static files
// (game/index.html and its ES modules) that a desktop browser plays offline
// with no build step and no network request. This program hands the entry
// in: it copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the vendored make.fun library — the same bytes
// the scorer rebuilds and compares against.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game locally with:  node serve.ts   (then open localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The grader mounts the output directory itself, so the root is only ever
// created-if-missing, never removed; the payload folders are copied fresh.
mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

// The caps below are the scorer's own (see the competition's gate): the
// dossier text is capped at 160 KiB, screenshots at 4 files of 256 KiB,
// the game at 993 files and 48 MiB with no path over 1,000 bytes.
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`Island Ring Rally handed in: dossier.json (${dossier.length} bytes) written to ${outDir}`);
