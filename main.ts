// Tideglass Cove — make.fun hand-in program.
//
// The game is the static site in game/ (index.html plus ES modules under
// game/src/, no build step, no network, every sound synthesised). Running
// this file with Node copies game/ and screenshots/ into the output
// directory and writes dossier.json there with the vendored make.fun
// library — the summary the judge reads. In the grader's container the
// output is /output; locally, point MAKEFUN_OUTPUT_DIR at a scratch folder:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// To play the game itself, serve game/ with any static file server, e.g.
//   python3 -m http.server --directory game 8080
// then open the page in a browser.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

// The hand-in clears its own previous output (game/, screenshots/,
// dossier.json) so a reused scratch folder cannot smuggle stale files into
// the dossier. That is only safe when the output is not the repository
// itself or a folder containing it — refuse those outright.
if (outputDir === repoRoot || repoRoot.startsWith(outputDir + sep)) {
  console.error(
    `tideglass-cove: output directory ${outputDir} contains the repository — ` +
      'point MAKEFUN_OUTPUT_DIR at a scratch folder instead.',
  );
  process.exit(1);
}

// Caps mirror the scorer's own limits: at most 4 screenshots of 256 KiB
// each, a bounded game tree, and a dossier text budget. Handing the same
// numbers to buildDossier means a local run refuses exactly what the
// scorer would refuse, before anything is submitted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) {
    cpSync(from, to, { recursive: true });
  }
}

// Preflight: fail early with a plain-language message if the two pieces the
// judge needs are not where they belong, instead of a cryptic copy error.
for (const required of ['game/index.html', 'game/src/main.js']) {
  if (!existsSync(join(repoRoot, required))) {
    console.error(`tideglass-cove: missing ${required} — run this from the repository root.`);
    process.exit(1);
  }
}
const shotCount = existsSync(join(repoRoot, 'screenshots'))
  ? readdirSync(join(repoRoot, 'screenshots')).filter((n) => !n.startsWith('.')).length
  : 0;
if (shotCount < 3 || shotCount > 4) {
  console.error(
    `tideglass-cove: screenshots/ holds ${shotCount} images — the entry needs 3 or 4, ` +
      'the first by name being the cover.',
  );
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
for (const stale of ['game', 'screenshots', 'dossier.json']) {
  rmSync(join(outputDir, stale), { recursive: true, force: true });
}
copyTree('game');
copyTree('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log(
    `tideglass-cove: dossier written to ${join(outputDir, 'dossier.json')} ` +
      `(game/ + ${shotCount} screenshots)`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`tideglass-cove: no dossier written — ${err.message}`);
    process.exit(1);
  }
  throw err;
}
