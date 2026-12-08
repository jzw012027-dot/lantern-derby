// Lantern Derby — the hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ (open game/index.html in a browser and
// play; nothing is built and nothing is fetched). This program packages it for
// make.fun: it copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the vendored library, exactly as the grader will rebuild it.
//
// Run it locally the way the grader does, minus the container:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader.)
// Play the game locally with:  node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps, mirrored so a local run refuses what the scorer would refuse:
// dossier text 160 KiB, at most 4 screenshots of 256 KiB, game/ within its file and
// byte budgets and path length.
const caps: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
if (existsSync(join(repoDir, 'screenshots'))) {
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(outputDir, 'dossier.json')} (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: the dossier was refused: ${err.message}`);
    console.error('Fix the files it names (see the caps in this file) and run me again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
