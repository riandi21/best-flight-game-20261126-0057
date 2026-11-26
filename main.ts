// Sky Courier: Storm Run — the hand-in program (Node 22, stdlib only).
// It copies this repository's game/ and screenshots/ into the output
// directory and writes output/dossier.json with the vendored make.fun
// library, so the judge can read the game. Outside the grader, set
// MAKEFUN_OUTPUT_DIR to choose where the output goes:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Running it twice writes the same bytes every time.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(root, 'game');
const shotsDir = join(root, 'screenshots');

if (!existsSync(gameDir)) {
  throw new Error('game/ is missing from this repository');
}
if (!existsSync(shotsDir)) {
  throw new Error('screenshots/ is missing from this repository');
}
const shotFiles = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
if (shotFiles.length < 3 || shotFiles.length > 4) {
  throw new Error(`screenshots/ must hold 3 or 4 images, found ${shotFiles.length}`);
}

mkdirSync(outDir, { recursive: true });
cpSync(gameDir, join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });

// The scorer's caps: only text_max_bytes shapes the bytes, the rest refuse
// an entry the scorer would refuse (a fifth screenshot or one over 256 KiB,
// more than 993 files in game/ or 48 MiB of game files in all, a game/ path
// over 1000 bytes; game/ shares the output cap of 1000 entries with the
// screenshots/ and the dossier itself).
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
