// Emberfall Court — packaging entry for the make.fun grader (Node 22).
//
// `node main.ts` stages this entry into the output directory (/output,
// or $MAKEFUN_OUTPUT_DIR for a local dry run):
//   game/         the playable static files, exactly as authored
//   screenshots/  the four stills (first by name is the cover)
//   dossier.json  assembled by the vendored library in vendor/
//
// The caps mirror the bounty gate, so a local run fails in the same
// place the grader would. Exit code 0 means the dossier was written.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function stage(from: string, to: string): number {
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true });
  let files = 0;
  for (const name of readdirSync(to, { recursive: true }) as string[]) {
    if (statSync(join(to, name)).isFile()) files += 1;
  }
  return files;
}

const gameFiles = stage(join(here, 'game'), join(out, 'game'));
const shotsFrom = join(here, 'screenshots');
const shotFiles = existsSync(shotsFrom) ? stage(shotsFrom, join(out, 'screenshots')) : 0;

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(
    `Emberfall Court staged in ${out}: ${gameFiles} game files, `
    + `${shotFiles} screenshots, dossier.json ${Buffer.byteLength(dossier)} bytes.`,
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Emberfall Court does not fit the gate: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
